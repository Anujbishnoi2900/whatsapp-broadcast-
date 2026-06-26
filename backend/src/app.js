// NOTE: dotenv is loaded exclusively in server.js (and worker.js for the worker process).
// Do NOT add require('dotenv').config() here.

const express    = require('express');
const helmet     = require('helmet');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const { getIO }  = require('./socket/socketManager');

const authRoutes         = require('./routes/auth.routes');
const studentRoutes      = require('./routes/student.routes');
const batchRoutes        = require('./routes/batch.routes');
const templateRoutes     = require('./routes/template.routes');
const broadcastRoutes    = require('./routes/broadcast.routes');
const dashboardRoutes    = require('./routes/dashboard.routes');
const whatsappRoutes     = require('./routes/whatsapp.routes');
const conversationRoutes = require('./routes/conversation.routes');
const aiRoutes           = require('./routes/ai.routes');

const app = express();

app.use(helmet());
app.use(cors({
  origin:         process.env.FRONTEND_URL || 'http://localhost:5173',
  methods:        ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials:    true,
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 200,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});
app.use('/api', globalLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});
app.use('/api/auth', authLimiter);

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ── Internal worker → server bridge ──────────────────────────────────────────
// Worker process calls this endpoint to:
//   1. Emit Socket.IO events to frontend clients (progress updates)
//   2. Send WhatsApp messages (when WORKER_WHATSAPP=false, server owns WhatsApp)
//
// Protected by x-internal-key — NOT a public endpoint.
app.post('/internal/socket-emit', (req, res) => {
  const internalKey = process.env.INTERNAL_KEY || 'worker-internal';
  if (req.headers['x-internal-key'] !== internalKey) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { event, data } = req.body;
  if (!event) return res.status(400).json({ error: 'event is required' });

  // ── Emit to all connected frontend Socket.IO clients ─────────────────────
  const io = getIO();
  if (io) io.emit(event, data);

  // ── Handle: worker asks server to send a WhatsApp message ─────────────────
  // This is the CORE FIX: when WORKER_WHATSAPP=false, the worker cannot send
  // WhatsApp messages directly (it has no Puppeteer session). Instead it calls
  // this endpoint with event='worker:send_message', and the server — which owns
  // the WhatsApp session — sends the message on behalf of the worker.
  if (event === 'worker:send_message' && data?.phone && data?.message) {
    const whatsapp = app.get('whatsapp');

    if (!whatsapp) {
      console.error('[App] worker:send_message — WhatsApp service not initialised');
      return res.status(503).json({ error: 'WhatsApp service not available' });
    }

    if (whatsapp.getStatus() !== 'ready') {
      const status = whatsapp.getStatus();
      console.error(`[App] worker:send_message — WhatsApp not ready (status: ${status})`);
      return res.status(503).json({
        error: `WhatsApp is not ready (status: ${status}). Scan the QR code first.`,
      });
    }

    // Send the message — respond immediately so worker is not blocked
    whatsapp.sendMessage(data.phone, data.message)
      .then(() => {
        console.log(`[App] Message sent to ${data.phone}`);
      })
      .catch((err) => {
        console.error(`[App] Failed to send message to ${data.phone}: ${err.message}`);
      });

    return res.json({ ok: true });
  }

  // ── Handle: AI auto-reply ─────────────────────────────────────────────────
  if (event === 'ai:auto_reply' && data?.phone && data?.message) {
    const whatsapp = app.get('whatsapp');
    if (whatsapp && whatsapp.getStatus() === 'ready') {
      whatsapp.sendMessage(data.phone, data.message).catch((err) => {
        console.error('[App] AI auto-reply send failed:', err.message);
      });
    }
    return res.json({ ok: true });
  }

  res.json({ ok: true });
});

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/students',      studentRoutes);
app.use('/api/batches',       batchRoutes);
app.use('/api/templates',     templateRoutes);
app.use('/api/broadcasts',    broadcastRoutes);
app.use('/api/dashboard',     dashboardRoutes);
app.use('/api/whatsapp',      whatsappRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/ai',            aiRoutes);

app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status  = err.status || 500;
  const message = err.message || 'Internal server error';
  if (process.env.NODE_ENV !== 'production') console.error('[Error]', err);
  else console.error(`[Error] ${status} ${message}`);
  res.status(status).json({ error: message });
});

module.exports = app;