const express = require('express');
const { db, hashPassword, getAllSettings, setSetting, logAudit } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');
const { getGmailStatus } = require('../services/gmailService');
const { getWhatsAppStatus } = require('../services/whatsappService');
const { getTelegramStatus } = require('../services/telegramService');

const router = express.Router();

const SECRET_KEYS = new Set([
  'gmail_app_password',
  'whatsapp_cloud_token',
  'telegram_bot_token',
  'gemini_api_key',
  'openai_api_key'
]);

function maskValue(val) {
  if (!val) return '';
  if (val.length <= 6) return '••••••';
  return `••••••${val.slice(-4)}`;
}

// Recipient Groups
router.get('/groups', requireAuth, (_req, res) => {
  const groups = db.prepare('SELECT * FROM recipient_groups ORDER BY channel, id DESC').all().map(g => ({
    ...g,
    targets: JSON.parse(g.targets_json || '[]')
  }));
  res.json({ groups });
});

router.post('/groups', requireSuperAdmin, (req, res) => {
  const { name, channel, group_type, department = '', program = '', targets = [], description = '' } = req.body || {};
  if (!name || !channel || !group_type) {
    return res.status(400).json({ error: 'Group name, channel, and type are required' });
  }
  const cleanTargets = Array.isArray(targets)
    ? targets.map(t => String(t).trim()).filter(Boolean)
    : String(targets).split(/[\n,]+/).map(t => t.trim()).filter(Boolean);

  const info = db.prepare(`
    INSERT INTO recipient_groups (name, channel, group_type, department, program, targets_json, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name.trim(), channel, group_type, department, program, JSON.stringify(cleanTargets), description);

  logAudit(req.user, 'GROUP_CREATED', 'recipient_group', info.lastInsertRowid, `${name} (${channel})`);
  res.status(201).json({ id: info.lastInsertRowid });
});

router.put('/groups/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM recipient_groups WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Group not found' });

  const b = req.body || {};
  let targetsJson = existing.targets_json;
  if (b.targets !== undefined) {
    const cleanTargets = Array.isArray(b.targets)
      ? b.targets.map(t => String(t).trim()).filter(Boolean)
      : String(b.targets).split(/[\n,]+/).map(t => t.trim()).filter(Boolean);
    targetsJson = JSON.stringify(cleanTargets);
  }

  db.prepare(`
    UPDATE recipient_groups
    SET name = ?, channel = ?, group_type = ?, department = ?, program = ?, targets_json = ?, description = ?, is_active = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.channel ?? existing.channel,
    b.group_type ?? existing.group_type,
    b.department ?? existing.department,
    b.program ?? existing.program,
    targetsJson,
    b.description ?? existing.description,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
    existing.id
  );

  logAudit(req.user, 'GROUP_UPDATED', 'recipient_group', existing.id, b.name ?? existing.name);
  res.json({ ok: true });
});

router.delete('/groups/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM recipient_groups WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Group not found' });
  db.prepare('DELETE FROM recipient_groups WHERE id = ?').run(existing.id);
  logAudit(req.user, 'GROUP_DELETED', 'recipient_group', existing.id, existing.name);
  res.json({ ok: true });
});

// Users
router.get('/users', requireSuperAdmin, (_req, res) => {
  const users = db.prepare('SELECT id, name, email, role, department, is_active, created_at FROM users ORDER BY id ASC').all();
  res.json({ users });
});

router.post('/users', requireSuperAdmin, (req, res) => {
  const { name, email, password, role = 'hod', department = '' } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  if (!['super_admin', 'hod'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(cleanEmail);
  if (exists) return res.status(409).json({ error: 'User with this email already exists' });

  const info = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, department)
    VALUES (?, ?, ?, ?, ?)
  `).run(name.trim(), cleanEmail, hashPassword(password), role, role === 'hod' ? department : null);

  logAudit(req.user, 'USER_CREATED', 'user', info.lastInsertRowid, `${cleanEmail} (${role})`);
  res.status(201).json({ id: info.lastInsertRowid });
});

router.delete('/users/:id', requireSuperAdmin, (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own active account' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  logAudit(req.user, 'USER_DELETED', 'user', req.params.id, 'User deleted');
  res.json({ ok: true });
});

// Settings
router.get('/settings', requireSuperAdmin, (_req, res) => {
  const raw = getAllSettings();
  const masked = {};
  for (const [k, v] of Object.entries(raw)) {
    masked[k] = SECRET_KEYS.has(k) ? maskValue(v) : v;
  }
  res.json({
    settings: masked,
    statuses: {
      gmail: getGmailStatus(),
      whatsapp: getWhatsAppStatus(),
      telegram: getTelegramStatus()
    }
  });
});

router.put('/settings', requireSuperAdmin, (req, res) => {
  const updates = req.body || {};
  for (const [k, v] of Object.entries(updates)) {
    const val = String(v ?? '').trim();
    if (SECRET_KEYS.has(k) && val.startsWith('••••••')) {
      continue; // Keep existing secret unchanged
    }
    setSetting(k, val);
  }
  logAudit(req.user, 'SETTINGS_UPDATED', 'settings', '', 'Integration settings updated');
  res.json({
    ok: true,
    statuses: {
      gmail: getGmailStatus(),
      whatsapp: getWhatsAppStatus(),
      telegram: getTelegramStatus()
    }
  });
});

// Audit Logs
router.get('/audit-logs', requireAuth, (req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120').all();
  res.json({ logs });
});

module.exports = router;
