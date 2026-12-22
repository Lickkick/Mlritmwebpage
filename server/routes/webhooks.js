const express = require('express');
const crypto = require('node:crypto');
const { db, logAudit } = require('../db');

const router = express.Router();

// Meta WhatsApp Webhook Verification Challenge
router.get('/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'iic-mlritm-verify-2026';

  if (mode === 'subscribe' && token === expectedToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Meta WhatsApp Webhook Receiver (verifies X-Hub-Signature-256 when WHATSAPP_APP_SECRET is set)
router.post('/whatsapp', (req, res) => {
  const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
  if (appSecret) {
    const signature = req.headers['x-hub-signature-256'] || '';
    const rawBody = req.rawBody;
    if (!rawBody || !signature.startsWith('sha256=')) {
      return res.status(401).json({ error: 'Missing or invalid X-Hub-Signature-256' });
    }
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ error: 'Webhook signature mismatch' });
    }
  }

  const entries = req.body?.entry || [];
  for (const entry of entries) {
    for (const change of entry?.changes || []) {
      const messages = change?.value?.messages || [];
      for (const msg of messages) {
        const from = String(msg.from || '').trim();
        const text = String(msg.text?.body || '').trim().toUpperCase();
        if (from && ['STOP', 'UNSUBSCRIBE', 'OPTOUT', 'OPT OUT'].includes(text)) {
          const normalized = from.startsWith('+') ? from : `+${from}`;
          db.prepare(`
            INSERT INTO opt_outs (contact_value, channel, reason)
            VALUES (?, 'whatsapp', ?)
            ON CONFLICT(contact_value, channel) DO NOTHING
          `).run(normalized, text);
          logAudit(null, 'WHATSAPP_OPTOUT', 'opt_out', normalized, 'Recorded STOP/unsubscribe request');
        }
      }
    }
  }

  res.status(200).json({ received: true });
});

module.exports = router;
