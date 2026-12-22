const express = require('express');
const { db, logAudit } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');
const { runFollowupScheduleCheck, sendFollowupBatch } = require('../services/scheduler');

const router = express.Router();

router.get('/participation', requireAuth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const deptFilter = req.user.role === 'hod' && req.user.department ? req.user.department : null;

  const opps = db.prepare(`
    SELECT * FROM opportunities
    WHERE status IN ('approved', 'circulated')
    ORDER BY event_date DESC, id DESC
  `).all();

  const events = opps.map(opp => {
    const regs = deptFilter
      ? db.prepare('SELECT * FROM student_registrations WHERE opportunity_id = ? AND department = ? ORDER BY id DESC').all(opp.id, deptFilter)
      : db.prepare('SELECT * FROM student_registrations WHERE opportunity_id = ? ORDER BY id DESC').all(opp.id);

    const individualCount = regs.filter(r => r.participation_type === 'Individual').length;
    const teamRegistrations = regs.filter(r => r.participation_type === 'Team');
    const uniqueTeams = new Set(teamRegistrations.map(r => r.team_name.trim().toLowerCase()).filter(Boolean));
    const teamCount = uniqueTeams.size || teamRegistrations.length;

    const byDepartment = {};
    const byProgram = {};
    const mentors = new Set();

    for (const r of regs) {
      byDepartment[r.department] = (byDepartment[r.department] || 0) + 1;
      byProgram[r.program] = (byProgram[r.program] || 0) + 1;
      if (r.faculty_mentor) mentors.add(r.faculty_mentor);
    }

    const achievementCount = deptFilter
      ? db.prepare('SELECT COUNT(*) AS c FROM achievements WHERE opportunity_id = ? AND department = ?').get(opp.id, deptFilter).c
      : db.prepare('SELECT COUNT(*) AS c FROM achievements WHERE opportunity_id = ?').get(opp.id).c;

    const followup = db.prepare('SELECT id, scheduled_date, status, recipient_count, sent_count FROM followups WHERE opportunity_id = ?').get(opp.id);

    return {
      opportunity: opp,
      totalRegistered: regs.length,
      individualCount,
      teamCount,
      byDepartment,
      byProgram,
      facultyMentors: Array.from(mentors),
      completionStatus: opp.event_date && opp.event_date < today ? 'Completed' : 'Upcoming',
      achievementCount,
      followup: followup || null,
      students: regs
    };
  });

  res.json({ events });
});

router.get('/followups', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT f.*, o.title AS competition_name, o.organizer, o.event_date
    FROM followups f
    JOIN opportunities o ON o.id = f.opportunity_id
    ORDER BY f.scheduled_date ASC, f.id DESC
  `).all();

  const followups = rows.map(f => {
    const recipients = db.prepare(`
      SELECT fr.*, sr.roll_number, sr.department, sr.program,
             CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END AS has_submitted
      FROM followup_recipients fr
      JOIN student_registrations sr ON sr.id = fr.registration_id
      LEFT JOIN achievements a ON a.registration_id = fr.registration_id
      WHERE fr.followup_id = ?
      ORDER BY fr.id ASC
    `).all(f.id);

    return {
      ...f,
      submittedCount: recipients.filter(r => r.has_submitted).length,
      recipients
    };
  });

  res.json({ followups });
});

router.post('/followups/check-now', requireSuperAdmin, (_req, res) => {
  runFollowupScheduleCheck();
  res.json({ ok: true, message: 'Follow-up schedule synchronized.' });
});

router.put('/followups/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM followups WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Follow-up batch not found' });

  const { email_subject, email_body } = req.body || {};
  db.prepare(`
    UPDATE followups
    SET email_subject = ?, email_body = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(email_subject ?? existing.email_subject, email_body ?? existing.email_body, existing.id);

  logAudit(req.user, 'FOLLOWUP_EDITED', 'followup', existing.id, 'Updated follow-up email template');
  res.json({ ok: true });
});

router.post('/followups/:id/approve-send', requireSuperAdmin, async (req, res) => {
  try {
    const result = await sendFollowupBatch(req.params.id, req.user, { onlyUnsentOrReminders: false });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/followups/:id/remind', requireSuperAdmin, async (req, res) => {
  try {
    const result = await sendFollowupBatch(req.params.id, req.user, { onlyUnsentOrReminders: true });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/followups/:id/status', requireSuperAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!['paused', 'cancelled', 'pending_approval', 'scheduled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid follow-up status' });
  }
  const existing = db.prepare('SELECT * FROM followups WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Follow-up batch not found' });

  db.prepare(`UPDATE followups SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, existing.id);
  logAudit(req.user, 'FOLLOWUP_STATUS_CHANGED', 'followup', existing.id, `Follow-up status -> ${status}`);
  res.json({ ok: true, status });
});

module.exports = router;
