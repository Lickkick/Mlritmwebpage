const express = require('express');
const { db, getSetting, logAudit } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');
const { sendEmail, getGmailStatus } = require('../services/gmailService');
const { sendWhatsAppBroadcast, getWhatsAppStatus } = require('../services/whatsappService');
const { sendTelegramBroadcast, getTelegramStatus } = require('../services/telegramService');

const router = express.Router();

function buildPreviewMessage(opp, channel, baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const formUrl = `${cleanBase}/apply/${opp.id}`;

  if (channel === 'whatsapp') {
    const body = [
      `*IIC – MLRITM Opportunity Alert*`,
      `*${opp.title}*`,
      `Organizer: ${opp.organizer || 'N/A'}`,
      `Category: ${opp.category}`,
      opp.eligibility ? `Eligibility: ${opp.eligibility}` : '',
      opp.registration_deadline ? `Deadline: ${opp.registration_deadline}` : '',
      opp.event_date ? `Event Date: ${opp.event_date}` : '',
      opp.benefits ? `Benefits: ${opp.benefits}` : '',
      ``,
      `Register & unlock official competition link here:`,
      `${formUrl}`,
      `(Fill your basic IIC details to be redirected to the official website)`
    ].filter(Boolean).join('\n');
    return { subject: opp.title, body, formUrl };
  }

  if (channel === 'telegram') {
    const body = [
      `IIC – MLRITM Opportunity Alert`,
      `${opp.title} (${opp.category})`,
      `Organizer: ${opp.organizer || 'N/A'}`,
      `Deadline: ${opp.registration_deadline || 'See link'} | Event: ${opp.event_date || 'See link'}`,
      `Benefits: ${opp.benefits || 'Prizes & Certificates'}`,
      ``,
      `Submit IIC Interest & Proceed to Registration: ${formUrl}`
    ].join('\n');
    return { subject: opp.title, body, formUrl };
  }

  const subject = `[IIC-MLRITM] ${opp.title} — Register by ${opp.registration_deadline || 'Soon'}`;
  const body = [
    `Dear HODs, Faculty Mentors & Students,`,
    ``,
    `The Institution's Innovation Council (IIC) – MLRITM shares the following opportunity:`,
    ``,
    `Opportunity: ${opp.title}`,
    `Organizer: ${opp.organizer || 'N/A'}`,
    `Category: ${opp.category}`,
    `Eligibility: ${opp.eligibility || 'B.Tech / M.Tech / MBA students'}`,
    `Registration Deadline: ${opp.registration_deadline || 'Check official website'}`,
    `Event / Competition Date: ${opp.event_date || 'TBA'}`,
    `Benefits / Prizes: ${opp.benefits || 'Certificates & Awards'}`,
    ``,
    `Description:`,
    `${opp.description || 'See official announcement.'}`,
    ``,
    `Mandatory IIC Institutional Step:`,
    `Please fill the IIC – MLRITM Interest Form first using this link (you will be automatically redirected to the official registration portal):`,
    `${formUrl}`,
    ``,
    `Warm regards,`,
    `Institution's Innovation Council (IIC) – MLRITM, Hyderabad`
  ].join('\n');

  return { subject, body, formUrl };
}

router.get('/groups', requireAuth, (req, res) => {
  const { channel } = req.query;
  let sql = 'SELECT * FROM recipient_groups WHERE is_active = 1';
  const params = [];
  if (channel) {
    sql += ' AND channel = ?';
    params.push(channel);
  }
  sql += ' ORDER BY channel, id';
  const groups = db.prepare(sql).all(...params).map(g => ({
    ...g,
    targets: JSON.parse(g.targets_json || '[]')
  }));
  res.json({
    groups,
    statuses: {
      email: getGmailStatus(),
      whatsapp: getWhatsAppStatus(),
      telegram: getTelegramStatus()
    }
  });
});

router.get('/logs', requireAuth, (_req, res) => {
  const allGroups = db.prepare('SELECT id, name, targets_json FROM recipient_groups').all();
  const groupMap = new Map(allGroups.map(g => [g.id, { name: g.name, targets: JSON.parse(g.targets_json || '[]') }]));
  const optOuts = db.prepare('SELECT contact_value, channel, reason, created_at FROM opt_outs ORDER BY id DESC').all();

  const rows = db.prepare(`
    SELECT c.*, o.title AS opportunity_title, o.category AS opportunity_category, u.name AS approved_by_name
    FROM circulations c
    JOIN opportunities o ON o.id = c.opportunity_id
    LEFT JOIN users u ON u.id = c.approved_by
    ORDER BY c.id DESC
    LIMIT 100
  `).all().map(r => {
    const groupIds = JSON.parse(r.group_ids_json || '[]');
    const customRecipients = JSON.parse(r.custom_recipients_json || '[]');
    const groupNames = [];
    const targetSet = new Set(customRecipients);
    for (const gid of groupIds) {
      const g = groupMap.get(gid);
      if (g) {
        groupNames.push(g.name);
        g.targets.forEach(t => targetSet.add(t));
      }
    }
    return {
      ...r,
      group_ids: groupIds,
      custom_recipients: customRecipients,
      recipient_groups: groupNames,
      recipient_targets: Array.from(targetSet)
    };
  });
  res.json({ logs: rows, optOuts });
});

router.post('/preview', requireSuperAdmin, (req, res) => {
  const { opportunityId, channel = 'email' } = req.body || {};
  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(opportunityId);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found' });

  const baseUrl = getSetting('app_base_url', process.env.APP_BASE_URL || 'http://localhost:4000');
  const preview = buildPreviewMessage(opp, channel, baseUrl);
  res.json(preview);
});

router.post('/send', requireSuperAdmin, async (req, res) => {
  const {
    opportunityId,
    channel = 'email',
    groupIds = [],
    customRecipients = [],
    subject = '',
    messageBody = '',
    confirmed = false,
    scheduleOnly = false,
    idempotencyKey = ''
  } = req.body || {};

  if (!confirmed) {
    return res.status(400).json({ error: 'Explicit administrator approval & confirmation is required before circulating.' });
  }

  if (idempotencyKey) {
    const existingCirc = db.prepare('SELECT id, status, delivery_summary FROM circulations WHERE idempotency_key = ?').get(String(idempotencyKey));
    if (existingCirc) {
      return res.json({
        ok: true,
        deduplicated: true,
        circulationId: existingCirc.id,
        status: existingCirc.status,
        message: 'Duplicate send request ignored (idempotency key already processed).'
      });
    }
  }

  // Daily send limit guard
  const dailyLimit = Number(process.env.DAILY_SEND_LIMIT || 500);
  const sentToday = db.prepare("SELECT COUNT(*) AS c FROM circulations WHERE status = 'sent' AND date(sent_at) = date('now')").get().c;
  if (sentToday >= dailyLimit) {
    return res.status(429).json({ error: `Daily circulation limit (${dailyLimit}) reached. Increase DAILY_SEND_LIMIT in .env if needed.` });
  }

  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(opportunityId);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found' });
  if (opp.status === 'pending' || opp.status === 'rejected') {
    return res.status(400).json({ error: 'Opportunity must be approved in the Review/Approval Centre before circulation.' });
  }

  const selectedGroups = groupIds.length
    ? db.prepare(`SELECT * FROM recipient_groups WHERE id IN (${groupIds.map(() => '?').join(',')}) AND channel = ?`).all(...groupIds, channel)
    : [];

  const allTargets = new Set(customRecipients.map(x => String(x).trim()).filter(Boolean));
  const groupNames = [];
  for (const g of selectedGroups) {
    groupNames.push(g.name);
    const arr = JSON.parse(g.targets_json || '[]');
    for (const t of arr) allTargets.add(String(t).trim());
  }

  // Filter out opted-out contacts (STOP / UNSUBSCRIBE)
  const optedOutRows = (channel === 'whatsapp' || channel === 'email')
    ? db.prepare('SELECT lower(contact_value) AS val FROM opt_outs WHERE channel = ?').all(channel)
    : [];
  const optedOutSet = new Set(optedOutRows.map(r => r.val));
  const targetList = Array.from(allTargets).filter(t => !optedOutSet.has(t.toLowerCase()));

  if (!targetList.length && !groupNames.length) {
    return res.status(400).json({ error: 'Select at least one recipient group or enter an active (non-opted-out) recipient.' });
  }

  const finalBody = messageBody.trim()
    || buildPreviewMessage(opp, channel, getSetting('app_base_url', 'http://localhost:4000')).body;

  if (scheduleOnly) {
    const info = db.prepare(`
      INSERT INTO circulations (opportunity_id, channel, group_ids_json, custom_recipients_json, subject, message_body, status, mode, delivery_summary, approved_by, approved_at)
      VALUES (?, ?, ?, ?, ?, ?, 'scheduled', 'queued', ?, ?, datetime('now'))
    `).run(
      opp.id, channel, JSON.stringify(groupIds), JSON.stringify(customRecipients),
      subject || opp.title, finalBody,
      `Scheduled for ${groupNames.length} group(s), ${targetList.length} target(s)`,
      req.user.id
    );
    logAudit(req.user, 'CIRCULATION_SCHEDULED', 'circulation', info.lastInsertRowid, `${channel} for "${opp.title}"`);
    return res.status(201).json({ ok: true, id: info.lastInsertRowid, status: 'scheduled' });
  }

  let result;
  if (channel === 'email') {
    result = await sendEmail({
      to: targetList,
      subject: subject || `[IIC-MLRITM] ${opp.title}`,
      text: finalBody
    });
  } else if (channel === 'whatsapp') {
    result = await sendWhatsAppBroadcast({
      targets: targetList,
      messageBody: finalBody,
      groupNames
    });
  } else if (channel === 'telegram') {
    result = await sendTelegramBroadcast({
      targets: targetList,
      messageBody: finalBody,
      groupNames
    });
  } else {
    return res.status(400).json({ error: 'Unsupported circulation channel' });
  }

  const status = result.ok ? 'sent' : 'failed';
  const info = db.prepare(`
    INSERT INTO circulations (
      opportunity_id, channel, group_ids_json, custom_recipients_json,
      subject, message_body, status, mode, delivery_summary, idempotency_key, approved_by, approved_at, sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), CASE WHEN ? = 'sent' THEN datetime('now') ELSE NULL END)
  `).run(
    opp.id,
    channel,
    JSON.stringify(groupIds),
    JSON.stringify(customRecipients),
    subject || opp.title,
    finalBody,
    status,
    result.mode || 'demo',
    result.message || '',
    idempotencyKey ? String(idempotencyKey) : null,
    req.user.id,
    status
  );

  if (result.ok) {
    db.prepare(`UPDATE opportunities SET status = 'circulated', updated_at = datetime('now') WHERE id = ?`).run(opp.id);
  }

  logAudit(req.user, 'CIRCULATION_EXECUTED', 'circulation', info.lastInsertRowid, `${channel} (${result.mode}) for "${opp.title}": ${result.message}`);

  res.status(result.ok ? 201 : 502).json({
    ok: result.ok,
    circulationId: info.lastInsertRowid,
    status,
    mode: result.mode,
    message: result.message,
    shareUrl: result.shareUrl || null
  });
});

router.post('/:id/status', requireSuperAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!['paused', 'cancelled', 'approved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status transition' });
  }
  const existing = db.prepare('SELECT * FROM circulations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Circulation record not found' });
  if (existing.status === 'sent') {
    return res.status(400).json({ error: 'Already sent communications cannot be paused or cancelled' });
  }

  db.prepare('UPDATE circulations SET status = ? WHERE id = ?').run(status, existing.id);
  logAudit(req.user, 'CIRCULATION_STATUS_CHANGED', 'circulation', existing.id, `Status -> ${status}`);
  res.json({ ok: true, status });
});

module.exports = router;
