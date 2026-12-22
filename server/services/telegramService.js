const { getSetting } = require('../db');

function getTelegramStatus() {
  const token = getSetting('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN || '').trim();
  return {
    configured: Boolean(token),
    status: token ? 'configured' : 'awaiting_credentials'
  };
}

async function sendTelegramBroadcast({ targets = [], messageBody = '', groupNames = [] }) {
  const token = getSetting('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatIds = targets.map(t => String(t).trim()).filter(Boolean);

  if (!token) {
    return {
      ok: true,
      mode: 'demo',
      sentCount: chatIds.length || groupNames.length,
      message: `Telegram Bot Token not configured. Logged in Demo mode for ${chatIds.length || groupNames.length} channel/group(s).`
    };
  }

  let sentCount = 0;
  const errors = [];
  for (const chatId of chatIds) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: messageBody
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        sentCount += 1;
      } else {
        errors.push(`${chatId}: ${data.description || res.status}`);
      }
    } catch (err) {
      errors.push(`${chatId}: ${err.message}`);
    }
  }

  return {
    ok: sentCount > 0,
    mode: 'live',
    sentCount,
    message: errors.length
      ? `Sent to ${sentCount}/${chatIds.length}. Errors: ${errors.join('; ')}`
      : `Delivered via Telegram Bot API to ${sentCount} chat(s)`
  };
}

module.exports = {
  getTelegramStatus,
  sendTelegramBroadcast
};
