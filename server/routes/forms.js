const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const multer = require('multer');
const { db, UPLOAD_DIR, logAudit } = require('../db');
const { syncFollowupForOpportunity } = require('../services/scheduler');

const router = express.Router();

const PROGRAM_DEPARTMENTS = {
  'B.Tech': ['CSE', 'CSM', 'CSD', 'CIVIL', 'EEE', 'ECE', 'MECH'],
  'M.Tech': ['CAD/CAM', 'ES', 'CSE', 'SE'],
  'MBA': ['MBA']
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `evidence-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 }
});

// 1. Direct Student IIC Interest Form Context (no admin auth, returns ONLY opportunity public details; official_url stays locked until submit)
router.get('/interest/:opportunityId', (req, res) => {
  const opp = db.prepare(`
    SELECT id, title, organizer, category, description, eligibility,
           registration_deadline, event_date, participation_requirements, benefits, status
    FROM opportunities
    WHERE id = ? AND status IN ('approved', 'circulated')
  `).get(req.params.opportunityId);

  if (!opp) {
    return res.status(404).json({ error: 'Opportunity not found or not yet approved for student registration.' });
  }

  res.json({
    opportunity: opp,
    programDepartments: PROGRAM_DEPARTMENTS
  });
});

// 2. Submit Student IIC Institutional Interest Form
router.post('/interest/:opportunityId', (req, res) => {
  const opp = db.prepare(`
    SELECT id, title, organizer, official_url, event_date, status
    FROM opportunities
    WHERE id = ? AND status IN ('approved', 'circulated')
  `).get(req.params.opportunityId);

  if (!opp) {
    return res.status(404).json({ error: 'Opportunity not found or not open for registration.' });
  }

  const b = req.body || {};
  const requiredFields = ['full_name', 'roll_number', 'program', 'department', 'year_of_study', 'mobile_number', 'college_email', 'participation_type'];
  for (const field of requiredFields) {
    if (!String(b[field] || '').trim()) {
      return res.status(400).json({ error: `Missing required field: ${field.replace(/_/g, ' ')}` });
    }
  }

  const allowedDepts = PROGRAM_DEPARTMENTS[b.program];
  if (!allowedDepts || !allowedDepts.includes(b.department)) {
    return res.status(400).json({ error: 'Invalid program and department combination.' });
  }

  if (b.participation_type === 'Team' && !String(b.team_name || '').trim()) {
    return res.status(400).json({ error: 'Team name is required for Team participation.' });
  }

  if (b.dpdp_consent !== true && b.dpdp_consent !== 'true') {
    return res.status(400).json({ error: 'Please accept the IIC - MLRITM data consent checkbox to proceed.' });
  }

  const roll = String(b.roll_number).trim().toUpperCase();
  const email = String(b.college_email).trim().toLowerCase();

  const existing = db.prepare(`
    SELECT id, achievement_token FROM student_registrations
    WHERE opportunity_id = ? AND (upper(roll_number) = ? OR lower(college_email) = ?)
  `).get(opp.id, roll, email);

  if (existing) {
    return res.json({
      ok: true,
      alreadyRegistered: true,
      message: 'Your details have been recorded by IIC - MLRITM.',
      officialUrl: opp.official_url || '',
      achievementToken: existing.achievement_token
    });
  }

  const token = `ach_${opp.id}_${crypto.randomBytes(8).toString('hex')}`;
  const teamSize = b.participation_type === 'Team' ? Math.max(2, Number(b.team_size || 2)) : 1;

  const info = db.prepare(`
    INSERT INTO student_registrations (
      opportunity_id, full_name, roll_number, program, department, year_of_study,
      mobile_number, college_email, participation_type, team_name, team_size, faculty_mentor,
      achievement_token, dpdp_consent, dpdp_consent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
  `).run(
    opp.id,
    String(b.full_name).trim(),
    roll,
    b.program,
    b.department,
    String(b.year_of_study).trim(),
    String(b.mobile_number).trim(),
    email,
    b.participation_type,
    b.participation_type === 'Team' ? String(b.team_name || '').trim() : '',
    teamSize,
    String(b.faculty_mentor || '').trim(),
    token
  );

  // Sync next-day follow-up schedule for this competition
  syncFollowupForOpportunity(opp.id);
  logAudit(null, 'STUDENT_INTEREST_REGISTERED', 'student_registration', info.lastInsertRowid, `${roll} registered for "${opp.title}"`);

  res.status(201).json({
    ok: true,
    message: 'Your details have been recorded by IIC - MLRITM.',
    officialUrl: opp.official_url || '',
    registrationId: info.lastInsertRowid,
    achievementToken: token
  });
});

// 3. Unique-token Post-Competition Achievement Report Form Context
router.get('/achievement/:token', (req, res) => {
  const reg = db.prepare(`
    SELECT sr.*, o.title AS competition_name, o.organizer, o.event_date
    FROM student_registrations sr
    JOIN opportunities o ON o.id = sr.opportunity_id
    WHERE sr.achievement_token = ?
  `).get(req.params.token);

  if (!reg) {
    return res.status(404).json({ error: 'Invalid or expired IIC achievement reporting link.' });
  }

  const existing = db.prepare('SELECT * FROM achievements WHERE token = ?').get(req.params.token);
  if (existing) {
    existing.documents = JSON.parse(existing.documents_json || '[]');
  }

  res.json({
    registration: reg,
    existingSubmission: existing || null,
    canSubmit: !existing || Boolean(existing.allow_edit)
  });
});

// 4. Submit (or admin-unlocked edit) Post-Competition Achievement Report
router.post('/achievement/:token', upload.fields([
  { name: 'certificate', maxCount: 2 },
  { name: 'awardPhoto', maxCount: 2 },
  { name: 'projectPhoto', maxCount: 2 },
  { name: 'resultScreenshot', maxCount: 2 },
  { name: 'otherDocs', maxCount: 3 }
]), (req, res) => {
  const reg = db.prepare(`
    SELECT sr.*, o.title AS competition_name, o.organizer, o.event_date
    FROM student_registrations sr
    JOIN opportunities o ON o.id = sr.opportunity_id
    WHERE sr.achievement_token = ?
  `).get(req.params.token);

  if (!reg) {
    return res.status(404).json({ error: 'Invalid or expired IIC achievement reporting link.' });
  }

  const existing = db.prepare('SELECT * FROM achievements WHERE token = ?').get(req.params.token);
  if (existing && !existing.allow_edit) {
    return res.status(403).json({
      error: 'Achievement report has already been submitted. Contact IIC Administrator to enable corrections if needed.'
    });
  }

  const b = req.body || {};
  const participated = b.participated === 'No' ? 'No' : 'Yes';
  const qualified = b.qualified_next_round === 'Yes' ? 'Yes' : 'No';
  const wonAward = b.won_award === 'Yes' ? 'Yes' : 'No';

  const uploadedDocs = [];
  if (req.files) {
    for (const [field, fileArr] of Object.entries(req.files)) {
      for (const f of fileArr) {
        uploadedDocs.push({
          field,
          originalName: f.originalname,
          filename: f.filename,
          mimeType: f.mimetype,
          size: f.size
        });
      }
    }
  }

  let prevDocs = [];
  if (existing) {
    try {
      prevDocs = JSON.parse(existing.documents_json || '[]');
    } catch {
      prevDocs = [];
    }
  }
  const mergedDocs = [...prevDocs, ...uploadedDocs];

  if (existing) {
    db.prepare(`
      UPDATE achievements SET
        student_name = ?, roll_number = ?, department = ?, program = ?, college_email = ?, mobile_number = ?,
        competition_name = ?, organizer = ?, event_date = ?, participation_type = ?, team_name = ?, faculty_mentor = ?,
        participated = ?, qualified_next_round = ?, won_award = ?, achievement_category = ?, prize_award = ?, position = ?,
        project_title = ?, brief_description = ?, skills_gained = ?, challenges_faced = ?, key_outcomes = ?,
        documents_json = ?, allow_edit = 0, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      b.student_name || reg.full_name,
      b.roll_number || reg.roll_number,
      b.department || reg.department,
      b.program || reg.program,
      b.college_email || reg.college_email,
      b.mobile_number || reg.mobile_number,
      b.competition_name || reg.competition_name,
      b.organizer || reg.organizer,
      b.event_date || reg.event_date,
      b.participation_type || reg.participation_type,
      b.team_name ?? reg.team_name,
      b.faculty_mentor ?? reg.faculty_mentor,
      participated,
      qualified,
      wonAward,
      b.achievement_category || '',
      b.prize_award || '',
      b.position || 'Participant',
      b.project_title || '',
      b.brief_description || '',
      b.skills_gained || '',
      b.challenges_faced || '',
      b.key_outcomes || '',
      JSON.stringify(mergedDocs),
      existing.id
    );
  } else {
    db.prepare(`
      INSERT INTO achievements (
        opportunity_id, registration_id, token,
        student_name, roll_number, department, program, year_of_study, college_email, mobile_number,
        competition_name, organizer, event_date, participation_type, team_name, faculty_mentor,
        participated, qualified_next_round, won_award, achievement_category, prize_award, position,
        project_title, brief_description, skills_gained, challenges_faced, key_outcomes, documents_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reg.opportunity_id,
      reg.id,
      reg.achievement_token,
      b.student_name || reg.full_name,
      b.roll_number || reg.roll_number,
      b.department || reg.department,
      b.program || reg.program,
      reg.year_of_study || '',
      b.college_email || reg.college_email,
      b.mobile_number || reg.mobile_number,
      b.competition_name || reg.competition_name,
      b.organizer || reg.organizer,
      b.event_date || reg.event_date,
      b.participation_type || reg.participation_type,
      b.team_name ?? reg.team_name,
      b.faculty_mentor ?? reg.faculty_mentor,
      participated,
      qualified,
      wonAward,
      b.achievement_category || '',
      b.prize_award || '',
      b.position || 'Participant',
      b.project_title || '',
      b.brief_description || '',
      b.skills_gained || '',
      b.challenges_faced || '',
      b.key_outcomes || '',
      JSON.stringify(mergedDocs)
    );
  }

  db.prepare(`UPDATE followup_recipients SET status = 'submitted' WHERE registration_id = ?`).run(reg.id);
  logAudit(null, 'ACHIEVEMENT_SUBMITTED', 'achievement', reg.id, `${reg.roll_number} submitted achievement for "${reg.competition_name}"`);

  res.status(201).json({
    ok: true,
    message: 'Your competition achievement details have been successfully submitted to IIC - MLRITM.'
  });
});

module.exports = router;
