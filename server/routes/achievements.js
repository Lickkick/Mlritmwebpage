const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { db, UPLOAD_DIR, logAudit } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');
const { buildCsvBuffer, buildExcelBuffer, buildPdfBuffer } = require('../services/exportService');

const router = express.Router();

function queryAchievements(req) {
  const { opportunityId, department, program, mentor, position, search } = req.query || {};
  let sql = 'SELECT * FROM achievements WHERE 1=1';
  const params = [];

  if (req.user.role === 'hod' && req.user.department) {
    sql += ' AND department = ?';
    params.push(req.user.department);
  } else if (department && department !== 'ALL') {
    sql += ' AND department = ?';
    params.push(department);
  }

  if (opportunityId && opportunityId !== 'ALL') {
    sql += ' AND opportunity_id = ?';
    params.push(Number(opportunityId));
  }
  if (program && program !== 'ALL') {
    sql += ' AND program = ?';
    params.push(program);
  }
  if (mentor && mentor !== 'ALL') {
    sql += ' AND faculty_mentor = ?';
    params.push(mentor);
  }
  if (position && position !== 'ALL') {
    sql += ' AND position = ?';
    params.push(position);
  }
  if (search) {
    sql += ' AND (student_name LIKE ? OR roll_number LIKE ? OR competition_name LIKE ? OR project_title LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }

  sql += ' ORDER BY id DESC';
  return db.prepare(sql).all(...params);
}

router.get('/', requireAuth, (req, res) => {
  const rows = queryAchievements(req).map(r => ({
    ...r,
    documents: JSON.parse(r.documents_json || '[]')
  }));

  const eventsList = db.prepare('SELECT id, title FROM opportunities ORDER BY id DESC').all();
  const mentorsList = db.prepare("SELECT DISTINCT faculty_mentor FROM achievements WHERE faculty_mentor != '' ORDER BY faculty_mentor").all().map(m => m.faculty_mentor);

  res.json({ achievements: rows, eventsList, mentorsList });
});

router.get('/analytics', requireAuth, (req, res) => {
  const deptClause = (req.user.role === 'hod' && req.user.department)
    ? 'WHERE department = ?'
    : '';
  const params = (req.user.role === 'hod' && req.user.department) ? [req.user.department] : [];

  const rows = db.prepare(`SELECT * FROM achievements ${deptClause}`).all(...params);
  const regs = db.prepare(`SELECT * FROM student_registrations ${deptClause}`).all(...params);

  const byDepartment = {};
  for (const r of regs) {
    if (!byDepartment[r.department]) {
      byDepartment[r.department] = { department: r.department, registered: 0, participated: 0, finalists: 0, winners: 0 };
    }
    byDepartment[r.department].registered += 1;
  }
  for (const a of rows) {
    if (!byDepartment[a.department]) {
      byDepartment[a.department] = { department: a.department, registered: 0, participated: 0, finalists: 0, winners: 0 };
    }
    if (a.participated === 'Yes') byDepartment[a.department].participated += 1;
    if (a.position === 'Finalist' || a.qualified_next_round === 'Yes') byDepartment[a.department].finalists += 1;
    if (a.won_award === 'Yes' || ['Winner', 'First Runner-up', 'Second Runner-up'].includes(a.position)) {
      byDepartment[a.department].winners += 1;
    }
  }

  const byProgram = {};
  for (const r of regs) byProgram[r.program] = (byProgram[r.program] || 0) + 1;

  const byPosition = {};
  for (const a of rows) byPosition[a.position] = (byPosition[a.position] || 0) + 1;

  const summary = {
    totalRegistered: regs.length,
    totalReports: rows.length,
    participated: rows.filter(a => a.participated === 'Yes').length,
    qualified: rows.filter(a => a.qualified_next_round === 'Yes').length,
    finalists: rows.filter(a => a.position === 'Finalist').length,
    awardsWon: rows.filter(a => a.won_award === 'Yes').length
  };

  res.json({
    summary,
    byDepartment: Object.values(byDepartment),
    byProgram: Object.entries(byProgram).map(([program, count]) => ({ program, count })),
    byPosition: Object.entries(byPosition).map(([position, count]) => ({ position, count }))
  });
});

router.post('/:id/toggle-edit', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT id, allow_edit, student_name FROM achievements WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Achievement record not found' });

  const nextVal = existing.allow_edit ? 0 : 1;
  db.prepare('UPDATE achievements SET allow_edit = ? WHERE id = ?').run(nextVal, existing.id);
  logAudit(req.user, 'ACHIEVEMENT_EDIT_TOGGLED', 'achievement', existing.id, `allow_edit -> ${nextVal} for ${existing.student_name}`);
  res.json({ ok: true, allow_edit: Boolean(nextVal) });
});

router.get('/export/csv', requireAuth, (req, res) => {
  const rows = queryAchievements(req);
  const buf = buildCsvBuffer(rows);
  logAudit(req.user, 'EXPORT_CSV', 'achievement', '', `Exported ${rows.length} record(s)`);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="IIC_MLRITM_Achievements.csv"');
  res.send(buf);
});

router.get('/export/xlsx', requireAuth, async (req, res) => {
  const rows = queryAchievements(req);
  const buf = await buildExcelBuffer(rows);
  logAudit(req.user, 'EXPORT_XLSX', 'achievement', '', `Exported ${rows.length} record(s)`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="IIC_MLRITM_Achievements.xlsx"');
  res.send(buf);
});

router.get('/export/pdf', requireAuth, async (req, res) => {
  const rows = queryAchievements(req);
  const buf = await buildPdfBuffer(rows);
  logAudit(req.user, 'EXPORT_PDF', 'achievement', '', `Exported ${rows.length} record(s)`);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="IIC_MLRITM_Achievements.pdf"');
  res.send(buf);
});

router.get('/file/:filename', requireAuth, (req, res) => {
  const safeName = path.basename(req.params.filename);
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  res.sendFile(fullPath);
});

module.exports = router;
