const { getSetting } = require('../db');

function getWhatsAppConfig() {
  const token = getSetting('whatsapp_cloud_token', process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = getSetting('whatsapp_phone_number_id', process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const webhookRelayUrl = getSetting('whatsapp_webhook_relay_url', process.env.WHATSAPP_WEBHOOK_RELAY_URL || '').trim();

  return {
    token,
    phoneNumberId,
    webhookRelayUrl,
    cloudConfigured: Boolean(token && phoneNumberId),
    relayConfigured: Boolean(webhookRelayUrl),
    configured: Boolean((token && phoneNumberId) || webhookRelayUrl)
  };
}

function getWhatsAppStatus() {
  const cfg = getWhatsAppConfig();
  return {
    configured: cfg.configured,
    mode: cfg.cloudConfigured ? 'meta_cloud_api' : (cfg.relayConfigured ? 'webhook_relay' : 'awaiting_credentials'),
    phoneNumberId: cfg.phoneNumberId ? `...${cfg.phoneNumberId.slice(-4)}` : '',
    webhookRelayUrl: cfg.webhookRelayUrl || ''
  };
}

async function sendWhatsAppBroadcast({ targets = [], messageBody = '', groupNames = [] }) {
  const cfg = getWhatsAppConfig();
  const cleanTargets = targets.map(t => String(t).trim()).filter(Boolean);

  if (cfg.relayConfigured) {
    try {
      const res = await fetch(cfg.webhookRelayUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targets: cleanTargets,
          groupNames,
          message: messageBody,
          source: 'IIC-MLRITM'
        })
      });
      if (!res.ok) {
        return { ok: false, mode: 'webhook_relay', message: `Webhook relay HTTP ${res.status}` };
      }
      return {
        ok: true,
        mode: 'webhook_relay',
        sentCount: cleanTargets.length || groupNames.length,
        message: `Delivered via authorized WhatsApp Webhook Relay to ${cleanTargets.length || groupNames.length} target(s)`
      };
    } catch (err) {
      return { ok: false, mode: 'webhook_relay', message: err.message };
    }
  }

  if (cfg.cloudConfigured) {
    const phoneTargets = cleanTargets.filter(t => /^\+?\d{8,15}$/.test(t.replace(/[\s-]/g, '')));
    if (!phoneTargets.length) {
      return {
        ok: false,
        mode: 'meta_cloud_api',
        message: 'Meta WhatsApp Cloud API requires numeric E.164 phone targets. Group invite links alone cannot receive automated Cloud API posts.'
      };
    }

    let successCount = 0;
    const errors = [];
    for (const phone of phoneTargets) {
      const normalized = phone.replace(/[^\d]/g, '');
      try {
        const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(cfg.phoneNumberId)}/messages`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${cfg.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalized,
            type: 'text',
            text: { body: messageBody }
          })
        });
        if (res.ok) {
          successCount += 1;
        } else {
          const errData = await res.json().catch(() => ({}));
          errors.push(`${phone}: ${errData?.error?.message || res.status}`);
        }
      } catch (err) {
        errors.push(`${phone}: ${err.message}`);
      }
    }

    return {
      ok: successCount > 0,
      mode: 'meta_cloud_api',
      sentCount: successCount,
      message: errors.length
        ? `Sent to ${successCount}/${phoneTargets.length}. Errors: ${errors.join('; ')}`
        : `Sent via Meta WhatsApp Cloud API to ${successCount} recipient(s)`
    };
  }

  const encoded = encodeURIComponent(messageBody);
  return {
    ok: true,
    mode: 'demo',
    sentCount: groupNames.length || cleanTargets.length,
    shareUrl: `https://wa.me/?text=${encoded}`,
    message: `WhatsApp Business API not configured. Logged in Demo/Manual-Share mode for ${groupNames.length || cleanTargets.length} group(s); use Share via WhatsApp Web button to post.`
  };
}

module.exports = {
  getWhatsAppConfig,
  getWhatsAppStatus,
  sendWhatsAppBroadcast
};
