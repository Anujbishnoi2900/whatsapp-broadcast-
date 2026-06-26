// Load .env from the backend root regardless of the process working directory.
// path.resolve(__dirname, '../.env') always resolves to backend/.env
// because __dirname is backend/src.
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const http = require('http');
const app  = require('./app');
const { initSocket, setWhatsAppStatusProvider } = require('./socket/socketManager');
const WhatsAppService = require('./whatsapp/WhatsAppService');
const { testConnection } = require('./config/db');

const PORT = parseInt(process.env.PORT, 10) || 3000;

// ── Validate required environment variables ───────────────────────────────────
const REQUIRED_ENV = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET', 'REDIS_HOST'];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`[Startup] Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

// Safety guard: JWT_SECRET must not be left as the example placeholder
if (process.env.JWT_SECRET === 'replace_with_a_long_random_secret_string_at_least_32_chars' ||
    process.env.JWT_SECRET === 'REPLACE_WITH_64_CHAR_RANDOM_HEX_STRING' ||
    process.env.JWT_SECRET.length < 32) {
  console.error('[Startup] JWT_SECRET is insecure or still the example placeholder. Set a strong random value in .env');
  process.exit(1);
}

async function start() {
  // ── Verify DB connectivity before accepting traffic ───────────────────────
  try {
    await testConnection();
  } catch (err) {
    console.error('[Startup] MySQL connection failed:', err.message);
    process.exit(1);
  }

  // ── Create HTTP server ────────────────────────────────────────────────────
  const server = http.createServer(app);

  // ── Attach Socket.IO ──────────────────────────────────────────────────────
  const io = initSocket(server);

  // ── Initialise WhatsApp service ───────────────────────────────────────────
  const whatsappService = new WhatsAppService(io);

  // Register the status provider BEFORE any socket connects
  setWhatsAppStatusProvider(() => whatsappService.getStatus());

  // Expose on Express app so route controllers can call it
  app.set('whatsapp', whatsappService);

  // Start WhatsApp (non-blocking — QR will be emitted via Socket.IO)
  whatsappService.init().catch((err) => {
    console.error('[WhatsApp] Init error:', err.message);
  });

  // ── Start listening ───────────────────────────────────────────────────────
  server.listen(PORT, () => {
    console.log(`[Server] API server running on http://localhost:${PORT}`);
    console.log(`[Server] Socket.IO ready`);
    console.log(`[Server] WhatsApp engine initialising...`);
  });

  // ── Graceful shutdown ─────────────────────────────────────────────────────
  const shutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);

    server.close(async () => {
      console.log('[Server] HTTP server closed');

      try {
        if (whatsappService.client) {
          await whatsappService.client.destroy();
          console.log('[Server] WhatsApp client destroyed');
        }
      } catch (err) {
        console.warn('[Server] WhatsApp destroy error:', err.message);
      }

      console.log('[Server] Shutdown complete');
      process.exit(0);
    });

    // Force exit after 10 seconds if graceful shutdown hangs
    setTimeout(() => {
      console.error('[Server] Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled rejection:', reason);
  });

  process.on('uncaughtException', (err) => {
    console.error('[Server] Uncaught exception:', err);
    process.exit(1);
  });
}

start();
