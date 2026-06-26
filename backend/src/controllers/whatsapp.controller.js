/**
 * GET /api/whatsapp/status
 */
async function getStatus(req, res, next) {
  try {
    const whatsapp = req.app.get('whatsapp');
    res.json({
      data: {
        status: whatsapp.getStatus(),
        qr: whatsapp.getQR(),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/whatsapp/logout
 */
async function logout(req, res, next) {
  try {
    const whatsapp = req.app.get('whatsapp');
    await whatsapp.logout();
    res.json({ message: 'WhatsApp session logged out successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStatus, logout };
