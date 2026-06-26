const { Client, LocalAuth } = require('whatsapp-web.js');

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAY_MS     = 5000;

class WhatsAppService {
  static _instance = null;

  constructor(io) {
    this.io                = io;
    this.client            = null;
    this.status            = 'initializing';
    this.qr                = null;
    this.reconnectAttempts = 0;
    this._reconnectTimer   = null;
    WhatsAppService._instance = this;
  }

  static getInstance() {
    if (!WhatsAppService._instance) throw new Error('WhatsAppService has not been initialised yet.');
    return WhatsAppService._instance;
  }

  async init() {
    if (this.client) {
      try { await this.client.destroy(); } catch (_) {}
      this.client = null;
    }

    this.client = new Client({
      authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu',
        ],
      },
    });

    this.client.on('qr', (qr) => {
      this.qr = qr;
      this.status = 'qr';
      console.log('[WhatsApp] QR code generated');
      this.io.emit('qr', { qr });
    });

    this.client.on('ready', () => {
      this.status = 'ready';
      this.qr = null;
      this.reconnectAttempts = 0;
      console.log('[WhatsApp] Session ready');
      this.io.emit('whatsapp:ready', {});
    });

    this.client.on('authenticated', () => console.log('[WhatsApp] Authenticated'));

    this.client.on('auth_failure', (msg) => {
      this.status = 'failed';
      console.error('[WhatsApp] Auth failure:', msg);
      this.io.emit('whatsapp:failed', { reason: msg });
    });

    this.client.on('disconnected', (reason) => {
      this.status = 'disconnected';
      console.warn('[WhatsApp] Disconnected:', reason);
      this.io.emit('whatsapp:disconnected', { reason });
      this._scheduleReconnect();
    });

    // ── INCOMING MESSAGE HANDLER ──────────────────────────────────────────
    this.client.on('message', async (msg) => {
      try {
        // ── Ignore non-personal messages ─────────────────────────────────
        // @g.us   = group messages
        // @lid    = WhatsApp internal LID system messages (not real user msgs)
        // @newsletter = WhatsApp newsletter/channel messages
        // status@broadcast = status updates
        if (
          msg.isGroupMsg ||
          msg.from === 'status@broadcast' ||
          msg.from.endsWith('@lid') ||
          msg.from.endsWith('@newsletter') ||
          msg.from.endsWith('@broadcast') ||
          msg.from.endsWith('@g.us')
        ) return;

        // Ignore empty messages
        if (!msg.body || msg.body.trim() === '') return;

        const phone = msg.from.replace('@c.us', '');
        const body  = msg.body;

        console.log(`[WhatsApp] Incoming from ${phone}: "${body.slice(0, 60)}"`);
        this.io.emit('whatsapp:incoming', {
          phone,
          message:   body,
          timestamp: new Date().toISOString(),
        });

        // Find student record
        const { pool } = require('../config/db');
        const [studentRows] = await pool.query(
          'SELECT id FROM students WHERE phone = ? AND deleted_at IS NULL LIMIT 1',
          [phone]
        );
        const studentId = studentRows[0]?.id || null;

        // Find or create conversation
        const convRepo = require('../repositories/conversation.repository');
        const conversation = await convRepo.findOrCreateConversation(phone, studentId);

        // Save inbound message
        await convRepo.addMessage({
          conversationId: conversation.id,
          direction:      'inbound',
          content:        body,
          sentBy:         'student',
        });

        // Queue AI reply (non-blocking — ignore if AI queue not available)
        try {
          const { getAiReplyQueue } = require('../ai/queues/aiQueues');
          await getAiReplyQueue().add('process-reply', {
            phone,
            studentId,
            incomingMsg:    body,
            conversationId: conversation.id,
            userId:         1,
          });
        } catch (_) {
          // AI module not available — skip silently
        }

      } catch (err) {
        console.error('[WhatsApp] Incoming message handler error:', err.message);
      }
    });
    // ─────────────────────────────────────────────────────────────────────

    try {
      await this.client.initialize();
    } catch (err) {
      console.error('[WhatsApp] Failed to initialize client:', err.message);
      this.status = 'failed';
      this.io.emit('whatsapp:failed', { reason: err.message });
    }
  }

  _scheduleReconnect() {
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.status = 'failed';
      console.error('[WhatsApp] Max reconnect attempts reached. Giving up.');
      this.io.emit('whatsapp:failed', { reason: 'Max reconnect attempts reached' });
      return;
    }
    this.reconnectAttempts += 1;
    console.log(`[WhatsApp] Reconnect attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${RECONNECT_DELAY_MS / 1000}s`);
    if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(async () => {
      this._reconnectTimer = null;
      try { await this.init(); }
      catch (err) {
        console.error('[WhatsApp] Reconnect init failed:', err.message);
        this._scheduleReconnect();
      }
    }, RECONNECT_DELAY_MS);
  }

  getQR()     { return this.qr; }
  getStatus() { return this.status; }

  async logout() {
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
    try { if (this.client) await this.client.logout(); } catch (err) { console.warn('[WhatsApp] Logout error (ignored):', err.message); }
    try { if (this.client) await this.client.destroy(); } catch (err) { console.warn('[WhatsApp] Destroy error (ignored):', err.message); }
    this.client = null;
    this.status = 'initializing';
    this.qr = null;
    this.reconnectAttempts = 0;
    this.io.emit('whatsapp:logged_out', {});
    console.log('[WhatsApp] Logged out');
  }

  /**
   * Send a WhatsApp message to a phone number.
   *
   * FIX: New WhatsApp-web.js versions use LID (Linked Identity) internally.
   * Sending directly to `phone@c.us` causes "No LID for user" error.
   * Solution: use client.getNumberId() first to resolve the correct internal
   * chat ID (which may be a LID or @c.us depending on the contact), then
   * send to that resolved ID.
   *
   * @param {string} phone  - Phone number (digits only, with country code, no +)
   * @param {string} text   - Message text
   */
  async sendMessage(phone, text) {
    if (this.status !== 'ready') {
      throw new Error(`WhatsApp is not ready (status: ${this.status})`);
    }

    // Strip any existing suffix so we always pass clean digits
    const cleanPhone = phone.replace(/@c\.us|@s\.whatsapp\.net|@lid/g, '').trim();

    // getNumberId resolves the correct internal ID for this number.
    // Returns null if the number is not registered on WhatsApp.
    const numberId = await this.client.getNumberId(cleanPhone);

    if (!numberId) {
      throw new Error(
        `Phone number ${cleanPhone} is not registered on WhatsApp. ` +
        `Check the number has country code and is active on WhatsApp.`
      );
    }

    // numberId._serialized is the correct chatId (handles LID internally)
    return this.client.sendMessage(numberId._serialized, text);
  }
}

module.exports = WhatsAppService;