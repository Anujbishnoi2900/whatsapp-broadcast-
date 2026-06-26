const { Server } = require('socket.io');

/** @type {import('socket.io').Server|null} */
let io = null;

/** @type {Function|null} — injected by server.js after WhatsApp is ready */
let _getWhatsAppStatus = null;

/**
 * Register a callback that returns the current WhatsApp status string.
 * Called from server.js after WhatsAppService is constructed.
 * @param {() => string} fn
 */
function setWhatsAppStatusProvider(fn) {
  _getWhatsAppStatus = fn;
}

/**
 * Initialise Socket.IO on the given HTTP server.
 * Must be called once from server.js.
 *
 * @param {import('http').Server} httpServer
 * @returns {import('socket.io').Server}
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin:  process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // Emit current WhatsApp status immediately on connect.
    // _getWhatsAppStatus is set by server.js after WhatsAppService is created.
    if (typeof _getWhatsAppStatus === 'function') {
      try {
        socket.emit('whatsapp:status', { status: _getWhatsAppStatus() });
      } catch (err) {
        console.warn('[Socket.IO] Could not emit whatsapp:status:', err.message);
      }
    }

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

/**
 * Return the initialised Socket.IO server instance.
 * Returns null (does NOT throw) when called from the worker process
 * where Socket.IO is not available — callers must handle null.
 *
 * @returns {import('socket.io').Server|null}
 */
function getIO() {
  return io;
}

module.exports = { initSocket, getIO, setWhatsAppStatusProvider };
