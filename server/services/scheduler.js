const cron = require('node-cron');
const { db, getSetting, logAudit } = require('../db');
const { sendEmail } = require('./gmailService');

function addDaysIso(dateStr, days = 1) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function buildDefaultFollowupContent(opp) {
  const subject = `[IIC-MLRITM] Post-Competition Achievement Report: ${opp.title}`;
  const body = `Dear {{student_name}},\n\nYou registered with IIC - MLRITM for "${opp.title}" (${opp.organizer || 'Organizer'}) scheduled on ${opp.event_date || 'recent date'}.\n\nPlease fill out your competition participation and achievement report using your unique institutional link:\n{{achievement_link}}\n\nNote: This link is unique to your registration (${opp.title}). Upload your certificates or photographs if available.\n\nWarm regards,\nInstitution's Innovation Council (IIC) – MLRITM`;
  return { subject, body };
}

function syncFollowupForOpportunity(opportunityId) {
  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(opportunityId);
  if (!opp || !opp.event_date) return null;

  const regs = db.prepare('SELECT * FROM student_registrations WHERE opportunity_id = ?').all(opportunityId);
  if (!regs.length) return null;

  const nextDay = addDaysIso(opp.event_date, 1);
  if (!nextDay) return null;

  let followup = db.prepare('SELECT * FROM followups WHERE opportunity_id = ?').get(opportunityId);
  const defaults = buildDefaultFollowupContent(opp);

  if (!followup) {
    const initialStatus = todayIso() >= nextDay ? 'pending_approval' : 'scheduled';
    const info = db.prepare(`
      INSERT INTO followups (opportunity_id, scheduled_date, status, email_subject, email_body, recipient_count)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(opportunityId, nextDay, initialStatus, defaults.subject, defaults.body, regs.length);
    followup = db.prepare('SELECT * FROM followups WHERE id = ?').get(info.lastInsertRowid);
  } else {
    const updatedStatus = (followup.status === 'scheduled' && todayIso() >= nextDay)
      ? 'pending_approval'
      : followup.status;

    if (followup.status !== 'sent' && followup.status !== 'cancelled') {
      db.prepare(`
        UPDATE followups
        SET scheduled_date = ?, status = ?, recipient_count = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextDay, updatedStatus, regs.length, followup.id);
    } else {
      db.prepare(`
        UPDATE followups SET recipient_count = ?, updated_at = datetime('now') WHERE id = ?
      `).run(regs.length, followup.id);
    }
    followup = db.prepare('SELECT * FROM followups WHERE id = ?').get(followup.id);
  }

  // Ensure every registered student for THIS competition has a followup_recipient entry
  const insertRecip = db.prepare(`
    INSERT INTO followup_recipients (followup_id, registration_id, student_email, student_name, token, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
    ON CONFLICT(followup_id, registration_id) DO NOTHING
  `);

  for (const r of regs) {
    insertRecip.run(followup.id, r.id, r.college_email, r.full_name, r.achievement_token);
  }

  return followup;
}

function runFollowupScheduleCheck() {
  const opps = db.prepare(`
    SELECT DISTINCT o.id
    FROM opportunities o
    JOIN student_registrations sr ON sr.opportunity_id = o.id
    WHERE o.event_date IS NOT NULL AND o.event_date != ''
  `).all();

  for (const o of opps) {
    syncFollowupForOpportunity(o.id);
  }

  const today = todayIso();
  const promoted = db.prepare(`
    UPDATE followups
    SET status = 'pending_approval', updated_at = datetime('now')
    WHERE status = 'scheduled' AND scheduled_date <= ?
  `).run(today);

  if (promoted.changes > 0) {
    logAudit(null, 'FOLLOWUP_READY_FOR_APPROVAL', 'followup', '', `${promoted.changes} follow-up batch(es) reached next-day schedule and await Admin approval`);
  }
}

async function sendFollowupBatch(followupId, actorUser, { onlyUnsentOrReminders = false } = {}) {
  const followup = db.prepare('SELECT * FROM followups WHERE id = ?').get(followupId);
  if (!followup) throw new Error('Follow-up batch not found');
  if (followup.status === 'cancelled' || followup.status === 'paused') {
    throw new Error(`Follow-up batch is currently ${followup.status}. Resume it before sending.`);
  }

  const baseUrl = getSetting('app_base_url', process.env.APP_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const recipients = db.prepare(`
    SELECT fr.*
    FROM followup_recipients fr
    LEFT JOIN achievements a ON a.registration_id = fr.registration_id
    WHERE fr.followup_id = ?
      AND a.id IS NULL
      ${onlyUnsentOrReminders ? "AND fr.status IN ('pending', 'sent', 'failed')" : "AND fr.status IN ('pending', 'failed')"}
  `).all(followupId);

  if (!recipients.length) {
    return { sentCount: 0, mode: 'none', message: 'All participants have already submitted their achievement reports or received emails.' };
  }

  let sentCount = 0;
  let lastMode = 'demo';

  for (const rec of recipients) {
    const link = `${baseUrl}/achievement/${rec.token}`;
    const personalizedBody = followup.email_body
      .replace(/\{\{student_name\}\}/g, rec.student_name)
      .replace(/\{\{achievement_link\}\}/g, link);

    const result = await sendEmail({
      to: rec.student_email,
      subject: followup.email_subject,
      text: personalizedBody
    });

    lastMode = result.mode;
    if (result.ok) {
      sentCount += 1;
      db.prepare(`
        UPDATE followup_recipients
        SET status = 'sent',
            sent_at = datetime('now'),
            reminder_count = reminder_count + ?,
            last_reminded_at = CASE WHEN ? > 0 THEN datetime('now') ELSE last_reminded_at END
        WHERE id = ?
      `).run(onlyUnsentOrReminders ? 1 : 0, onlyUnsentOrReminders ? 1 : 0, rec.id);
    } else {
      db.prepare(`UPDATE followup_recipients SET status = 'failed' WHERE id = ?`).run(rec.id);
    }
  }

  const totalSent = db.prepare(`SELECT COUNT(*) AS c FROM followup_recipients WHERE followup_id = ? AND status IN ('sent', 'submitted')`).get(followupId).c;
  db.prepare(`
    UPDATE followups
    SET status = 'sent',
        sent_count = ?,
        approved_by = COALESCE(approved_by, ?),
        approved_at = COALESCE(approved_at, datetime('now')),
        sent_at = datetime('now'),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(totalSent, actorUser?.id || null, followupId);

  logAudit(actorUser, onlyUnsentOrReminders ? 'FOLLOWUP_REMINDER_SENT' : 'FOLLOWUP_APPROVED_AND_SENT', 'followup', followupId,
    `Sent to ${sentCount} participant(s) in ${lastMode} mode`);

  return {
    sentCount,
    mode: lastMode,
    message: lastMode === 'live'
      ? `Follow-up email sent to ${sentCount} participant(s) via Gmail SMTP.`
      : `Follow-up prepared & logged in Demo mode for ${sentCount} participant(s). Configure Gmail SMTP in Settings to send live emails.`
  };
}

let schedulerTask = null;

function startScheduler() {
  runFollowupScheduleCheck();
  if (!schedulerTask) {
    schedulerTask = cron.schedule('*/15 * * * *', () => {
      try {
        runFollowupScheduleCheck();
      } catch (err) {
        console.error('[Scheduler] Error checking follow-ups:', err);
      }
    });
  }
}

module.exports = {
  addDaysIso,
  syncFollowupForOpportunity,
  runFollowupScheduleCheck,
  sendFollowupBatch,
  startScheduler
};
