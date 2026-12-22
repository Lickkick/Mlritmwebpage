const express = require('express');
const multer = require('multer');
const path = require('node:path');
const { db, UPLOAD_DIR, getSetting, logAudit } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');
const { CATEGORIES, buildFingerprint, findDuplicateOpportunity } = require('../services/aiExtractor');
const { parseLinkedInOpportunity } = require('../services/linkedinService');
const {
  getGmailStatus,
  testGmailConnection,
  syncNewGmailOpportunities,
  ingestSimulatedEmail,
  fetchRecentGmailMessages,
  discoverEmailGroups
} = require('../services/gmailService');
const { getWhatsAppStatus } = require('../services/whatsappService');
const { getTelegramStatus } = require('../services/telegramService');
const { syncFollowupForOpportunity } = require('../services/scheduler');

const router = express.Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `linkedin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
    }
  }),
  limits: { fileSize: 8 * 1024 * 1024 }
});

router.get('/overview', requireAuth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const deptFilter = req.user.role === 'hod' && req.user.department ? req.user.department : null;

  const totalOpportunities = db.prepare('SELECT COUNT(*) AS c FROM opportunities').get().c;
  const newOpportunities = db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE status = 'pending'").get().c;
  const approvedOpportunities = db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE status IN ('approved', 'circulated')").get().c;
  const opportunitiesCirculated = db.prepare("SELECT COUNT(DISTINCT opportunity_id) AS c FROM circulations WHERE status = 'sent'").get().c;

  const studentRegistrations = deptFilter
    ? db.prepare('SELECT COUNT(*) AS c FROM student_registrations WHERE department = ?').get(deptFilter).c
    : db.prepare('SELECT COUNT(*) AS c FROM student_registrations').get().c;

  const studentsParticipating = deptFilter
    ? db.prepare("SELECT COUNT(*) AS c FROM achievements WHERE participated = 'Yes' AND department = ?").get(deptFilter).c
    : db.prepare("SELECT COUNT(*) AS c FROM achievements WHERE participated = 'Yes'").get().c;

  const completedCompetitions = db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE event_date != '' AND event_date < ?").get(today).c;

  const achievementReportsReceived = deptFilter
    ? db.prepare('SELECT COUNT(*) AS c FROM achievements WHERE department = ?').get(deptFilter).c
    : db.prepare('SELECT COUNT(*) AS c FROM achievements').get().c;

  const awardsAndRecognitions = deptFilter
    ? db.prepare("SELECT COUNT(*) AS c FROM achievements WHERE won_award = 'Yes' AND department = ?").get(deptFilter).c
    : db.prepare("SELECT COUNT(*) AS c FROM achievements WHERE won_award = 'Yes'").get().c;

  const pendingFollowups = db.prepare("SELECT COUNT(*) AS c FROM followups WHERE status = 'pending_approval'").get().c;

  const recentInbox = db.prepare(`
    SELECT id, title, organizer, category, source, status, registration_deadline, event_date, created_at
    FROM opportunities
    ORDER BY id DESC
    LIMIT 6
  `).all();

  const recentCirculations = db.prepare(`
    SELECT c.id, c.channel, c.status, c.mode, c.sent_at, c.created_at, o.title AS opportunity_title
    FROM circulations c
    JOIN opportunities o ON o.id = c.opportunity_id
    ORDER BY c.id DESC
    LIMIT 6
  `).all();

  res.json({
    stats: {
      totalOpportunities,
      newOpportunities,
      approvedOpportunities,
      opportunitiesCirculated,
      studentRegistrations,
      studentsParticipating,
      completedCompetitions,
      achievementReportsReceived,
      awardsAndRecognitions,
      pendingFollowups
    },
    integrations: {
      gmail: getGmailStatus(),
      whatsapp: getWhatsAppStatus(),
      telegram: getTelegramStatus(),
      ai: {
        provider: getSetting('gemini_api_key') ? 'gemini' : (getSetting('openai_api_key') ? 'openai' : 'local_parser')
      }
    },
    recentInbox,
    recentCirculations
  });
});

router.get('/categories', requireAuth, (_req, res) => {
  res.json({ categories: CATEGORIES });
});

router.get('/', requireAuth, (req, res) => {
  const { status, source, category, search } = req.query;
  let sql = `
    SELECT o.*,
      (SELECT COUNT(*) FROM student_registrations sr WHERE sr.opportunity_id = o.id) AS registration_count,
      (SELECT COUNT(*) FROM circulations c WHERE c.opportunity_id = o.id AND c.status = 'sent') AS circulation_count
    FROM opportunities o
    WHERE 1=1
  `;
  const params = [];

  if (status && status !== 'all') {
    sql += ' AND o.status = ?';
    params.push(status);
  }
  if (source && source !== 'all') {
    sql += ' AND o.source = ?';
    params.push(source);
  }
  if (category && category !== 'all') {
    sql += ' AND o.category = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (o.title LIKE ? OR o.organizer LIKE ? OR o.description LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY o.id DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ opportunities: rows });
});

router.get('/gmail/status', requireAuth, (_req, res) => {
  res.json(getGmailStatus());
});

router.get('/gmail/messages', requireSuperAdmin, async (req, res) => {
  const eventOnly = req.query.eventOnly === 'true';
  const result = await fetchRecentGmailMessages({ eventOnly });
  res.json(result);
});

router.post('/gmail/discover-groups', requireSuperAdmin, async (_req, res) => {
  const result = await discoverEmailGroups();
  res.json(result);
});

router.post('/gmail/test', requireSuperAdmin, async (_req, res) => {
  const result = await testGmailConnection();
  res.json(result);
});

router.post('/gmail/sync', requireSuperAdmin, async (req, res) => {
  const result = await syncNewGmailOpportunities(req.user);
  res.json(result);
});

router.post('/gmail/simulate', requireSuperAdmin, async (req, res) => {
  const { subject, sender, receivedAt, body } = req.body || {};
  if (!subject || !body) {
    return res.status(400).json({ error: 'Email subject and body are required' });
  }
  const result = await ingestSimulatedEmail({ subject, sender, receivedAt, body }, req.user);
  if (!result.ok) {
    return res.status(400).json(result);
  }
  res.status(201).json(result);
});

router.post('/linkedin/parse', requireSuperAdmin, async (req, res) => {
  const { linkedinUrl, manualTitle, manualOrganizer, manualRegistrationLink, pastedText } = req.body || {};
  if (!linkedinUrl && !pastedText && !manualTitle) {
    return res.status(400).json({ error: 'Provide a LinkedIn post URL, pasted text, or manual title' });
  }
  const result = await parseLinkedInOpportunity({
    linkedinUrl,
    manualTitle,
    manualOrganizer,
    manualRegistrationLink,
    pastedText
  });
  const duplicate = findDuplicateOpportunity(result.extracted.title, result.extracted.organizer, result.extracted.official_url);
  res.json({ ...result, duplicate });
});

router.post('/linkedin/save', requireSuperAdmin, upload.single('screenshot'), async (req, res) => {
  const body = req.body || {};
  if (!body.title) {
    return res.status(400).json({ error: 'Opportunity title is required' });
  }

  if (body.ignoreDuplicate !== 'true') {
    const dup = findDuplicateOpportunity(body.title, body.organizer, body.official_url);
    if (dup) {
      return res.status(409).json({
        error: `Duplicate opportunity matches #${dup.id}: "${dup.title}"`,
        duplicate: dup
      });
    }
  }

  const fp = buildFingerprint(body.title, body.organizer, body.official_url);
  const screenshotPath = req.file ? req.file.filename : '';

  const info = db.prepare(`
    INSERT INTO opportunities (
      title, organizer, category, description, eligibility, registration_deadline, event_date,
      participation_requirements, benefits, official_url, contact_info,
      source, source_url, source_received_at, raw_content, screenshot_path, status, dedup_fingerprint
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'linkedin', ?, datetime('now'), ?, ?, 'pending', ?)
  `).run(
    body.title,
    body.organizer || '',
    body.category || 'Competitions',
    body.description || '',
    body.eligibility || '',
    body.registration_deadline || '',
    body.event_date || '',
    body.participation_requirements || '',
    body.benefits || '',
    body.official_url || '',
    body.contact_info || '',
    body.linkedin_url || '',
    body.raw_content || '',
    screenshotPath,
    fp
  );

  const created = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(info.lastInsertRowid);
  logAudit(req.user, 'LINKEDIN_OPPORTUNITY_SAVED', 'opportunity', created.id, `Saved "${created.title}" to Inbox`);
  res.status(201).json({ opportunity: created });
});

router.post('/', requireSuperAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ error: 'Title is required' });
  const fp = buildFingerprint(b.title, b.organizer, b.official_url);

  const info = db.prepare(`
    INSERT INTO opportunities (
      title, organizer, category, description, eligibility, registration_deadline, event_date,
      participation_requirements, benefits, official_url, contact_info,
      source, source_received_at, status, dedup_fingerprint
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?)
  `).run(
    b.title, b.organizer || '', b.category || 'Competitions', b.description || '',
    b.eligibility || '', b.registration_deadline || '', b.event_date || '',
    b.participation_requirements || '', b.benefits || '', b.official_url || '',
    b.contact_info || '', b.source || 'manual', b.status || 'pending', fp
  );

  const created = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(info.lastInsertRowid);
  logAudit(req.user, 'OPPORTUNITY_CREATED', 'opportunity', created.id, created.title);
  res.status(201).json({ opportunity: created });
});

router.put('/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Opportunity not found' });

  const b = req.body || {};
  const title = b.title ?? existing.title;
  const organizer = b.organizer ?? existing.organizer;
  const officialUrl = b.official_url ?? existing.official_url;
  const fp = buildFingerprint(title, organizer, officialUrl);

  db.prepare(`
    UPDATE opportunities SET
      title = ?, organizer = ?, category = ?, description = ?, eligibility = ?,
      registration_deadline = ?, event_date = ?, participation_requirements = ?,
      benefits = ?, official_url = ?, contact_info = ?, dedup_fingerprint = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    title,
    organizer,
    b.category ?? existing.category,
    b.description ?? existing.description,
    b.eligibility ?? existing.eligibility,
    b.registration_deadline ?? existing.registration_deadline,
    b.event_date ?? existing.event_date,
    b.participation_requirements ?? existing.participation_requirements,
    b.benefits ?? existing.benefits,
    officialUrl,
    b.contact_info ?? existing.contact_info,
    fp,
    existing.id
  );

  if (b.event_date && b.event_date !== existing.event_date) {
    syncFollowupForOpportunity(existing.id);
  }

  const updated = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(existing.id);
  logAudit(req.user, 'OPPORTUNITY_UPDATED', 'opportunity', existing.id, `Updated "${updated.title}"`);
  res.json({ opportunity: updated });
});

router.post('/:id/approve', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Opportunity not found' });

  db.prepare(`
    UPDATE opportunities
    SET status = CASE WHEN status = 'circulated' THEN 'circulated' ELSE 'approved' END,
        reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(req.user.id, existing.id);

  const updated = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(existing.id);
  logAudit(req.user, 'OPPORTUNITY_APPROVED', 'opportunity', existing.id, `Approved "${updated.title}"`);
  res.json({ opportunity: updated });
});

router.post('/:id/reject', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Opportunity not found' });

  db.prepare(`
    UPDATE opportunities
    SET status = 'rejected', reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(req.user.id, existing.id);

  const updated = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(existing.id);
  logAudit(req.user, 'OPPORTUNITY_REJECTED', 'opportunity', existing.id, `Rejected "${updated.title}"`);
  res.json({ opportunity: updated });
});

router.delete('/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Opportunity not found' });
  db.prepare('DELETE FROM opportunities WHERE id = ?').run(existing.id);
  logAudit(req.user, 'OPPORTUNITY_DELETED', 'opportunity', existing.id, `Deleted "${existing.title}"`);
  res.json({ ok: true });
});

module.exports = router;
