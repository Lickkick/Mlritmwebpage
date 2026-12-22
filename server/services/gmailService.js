const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const nodemailer = require('nodemailer');
const { db, getSetting, logAudit } = require('../db');
const { extractOpportunity, buildFingerprint, findDuplicateOpportunity } = require('./aiExtractor');

const OPPORTUNITY_KEYWORDS = [
  'hackathon', 'competition', 'internship', 'scholarship', 'research',
  'innovation', 'challenge', 'funding', 'grant', 'workshop', 'entrepreneur',
  'startup', 'scheme', 'aicte', 'dst', 'msme', 't-hub', 'ideathon', 'fellowship'
];

function getGmailConfig() {
  const user = getSetting('gmail_user', process.env.GMAIL_USER || 'iic@mlritm.ac.in').trim();
  const pass = getSetting('gmail_app_password', process.env.GMAIL_APP_PASSWORD || '').trim();
  const imapHost = getSetting('gmail_imap_host', process.env.GMAIL_IMAP_HOST || 'imap.gmail.com').trim();
  const imapPort = Number(getSetting('gmail_imap_port', process.env.GMAIL_IMAP_PORT || '993'));
  const smtpHost = getSetting('gmail_smtp_host', process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(getSetting('gmail_smtp_port', process.env.GMAIL_SMTP_PORT || '587'));
  const activationDate = getSetting('gmail_activation_date', process.env.GMAIL_ACTIVATION_DATE || '2026-12-03').trim();

  return {
    user,
    pass,
    imapHost,
    imapPort,
    smtpHost,
    smtpPort,
    activationDate,
    configured: Boolean(user && pass)
  };
}

function getGmailStatus() {
  const cfg = getGmailConfig();
  return {
    configured: cfg.configured,
    status: cfg.configured ? 'configured' : 'awaiting_credentials',
    user: cfg.user,
    activationDate: cfg.activationDate,
    imapHost: cfg.imapHost,
    smtpHost: cfg.smtpHost
  };
}

function isOpportunityEmail(subject = '', body = '') {
  const combined = `${subject} ${body}`.toLowerCase();
  return OPPORTUNITY_KEYWORDS.some(k => combined.includes(k));
}

async function testGmailConnection() {
  const cfg = getGmailConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      status: 'awaiting_credentials',
      message: 'Gmail App Password is not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD in Settings.'
    };
  }

  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false
  });

  try {
    await client.connect();
    await client.logout();

    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: { user: cfg.user, pass: cfg.pass }
    });
    await transporter.verify();

    return { ok: true, status: 'connected', message: `Connected to IMAP & SMTP for ${cfg.user}` };
  } catch (err) {
    return { ok: false, status: 'error', message: err.message };
  }
}

async function syncNewGmailOpportunities(actorUser = null) {
  const cfg = getGmailConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      mode: 'awaiting_credentials',
      scanned: 0,
      imported: 0,
      skippedDuplicates: 0,
      skippedHistorical: 0,
      message: `Gmail credentials not configured for ${cfg.user}. Activation date rule (${cfg.activationDate} onward) is active; configure credentials in Settings or use Simulate Incoming Email to test.`
    };
  }

  const activationFloor = new Date(`${cfg.activationDate}T00:00:00Z`);
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false
  });

  let scanned = 0;
  let imported = 0;
  let skippedDuplicates = 0;
  let skippedHistorical = 0;
  const importedItems = [];

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ since: activationFloor });
      const recentUids = uids.slice(-40);

      for (const uid of recentUids) {
        const msg = await client.fetchOne(uid, { source: true, envelope: true });
        if (!msg?.source) continue;
        scanned += 1;

        const parsed = await simpleParser(msg.source);
        const receivedAt = parsed.date || msg.envelope?.date || new Date();
        if (receivedAt < activationFloor) {
          skippedHistorical += 1;
          continue;
        }

        const messageId = parsed.messageId || `imap-${uid}-${receivedAt.toISOString()}`;
        const existingMsg = db.prepare('SELECT id FROM opportunities WHERE source_message_id = ?').get(messageId);
        if (existingMsg) {
          skippedDuplicates += 1;
          continue;
        }

        const subject = parsed.subject || '';
        const textBody = parsed.text || '';
        if (!isOpportunityEmail(subject, textBody)) {
          continue;
        }

        const sender = parsed.from?.text || '';
        const extracted = await extractOpportunity({ subject, text: textBody, sender });

        const dup = findDuplicateOpportunity(extracted.title, extracted.organizer, extracted.official_url);
        if (dup) {
          skippedDuplicates += 1;
          continue;
        }

        const fp = buildFingerprint(extracted.title, extracted.organizer, extracted.official_url);
        const info = db.prepare(`
          INSERT INTO opportunities (
            title, organizer, category, description, eligibility, registration_deadline, event_date,
            participation_requirements, benefits, official_url, contact_info,
            source, source_message_id, source_received_at, raw_content, status, dedup_fingerprint
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gmail', ?, ?, ?, 'pending', ?)
        `).run(
          extracted.title,
          extracted.organizer,
          extracted.category,
          extracted.description,
          extracted.eligibility,
          extracted.registration_deadline,
          extracted.event_date,
          extracted.participation_requirements,
          extracted.benefits,
          extracted.official_url,
          extracted.contact_info,
          messageId,
          receivedAt.toISOString(),
          `From: ${sender}\nSubject: ${subject}\n\n${textBody}`.slice(0, 4000),
          fp
        );

        imported += 1;
        importedItems.push({ id: info.lastInsertRowid, title: extracted.title });
      }
    } finally {
      lock.release();
    }
    await client.logout();

    logAudit(actorUser, 'GMAIL_SYNC', 'opportunity', '', `Scanned ${scanned}, imported ${imported}, duplicates ${skippedDuplicates}, historical skipped ${skippedHistorical}`);
    return { ok: true, mode: 'live', scanned, imported, skippedDuplicates, skippedHistorical, importedItems };
  } catch (err) {
    return { ok: false, mode: 'error', scanned, imported, skippedDuplicates, skippedHistorical, message: err.message };
  }
}

async function ingestSimulatedEmail({ subject, sender, receivedAt, body }, actorUser = null) {
  const cfg = getGmailConfig();
  const activationFloor = new Date(`${cfg.activationDate}T00:00:00Z`);
  const msgDate = receivedAt ? new Date(receivedAt) : new Date();

  if (Number.isNaN(msgDate.getTime())) {
    return { ok: false, error: 'Invalid receivedAt timestamp' };
  }
  if (msgDate < activationFloor) {
    return {
      ok: false,
      rejectedHistorical: true,
      error: `Email dated ${msgDate.toISOString().slice(0, 10)} is before the Gmail activation date (${cfg.activationDate}). Historical emails are never processed.`
    };
  }

  const extracted = await extractOpportunity({ subject, text: body, sender });
  const dup = findDuplicateOpportunity(extracted.title, extracted.organizer, extracted.official_url);
  if (dup) {
    return {
      ok: false,
      duplicate: dup,
      error: `Duplicate opportunity detected (matches existing #${dup.id}: "${dup.title}" from ${dup.source}).`
    };
  }

  const fp = buildFingerprint(extracted.title, extracted.organizer, extracted.official_url);
  const messageId = `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const result = db.prepare(`
    INSERT INTO opportunities (
      title, organizer, category, description, eligibility, registration_deadline, event_date,
      participation_requirements, benefits, official_url, contact_info,
      source, source_message_id, source_received_at, raw_content, status, dedup_fingerprint
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gmail', ?, ?, ?, 'pending', ?)
  `).run(
    extracted.title,
    extracted.organizer,
    extracted.category,
    extracted.description,
    extracted.eligibility,
    extracted.registration_deadline,
    extracted.event_date,
    extracted.participation_requirements,
    extracted.benefits,
    extracted.official_url,
    extracted.contact_info,
    messageId,
    msgDate.toISOString(),
    `From: ${sender || 'external@example.com'}\nSubject: ${subject}\n\n${body}`,
    fp
  );

  const created = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(result.lastInsertRowid);
  logAudit(actorUser, 'GMAIL_SIMULATE_INGEST', 'opportunity', created.id, `Ingested "${created.title}"`);
  return { ok: true, opportunity: created, extracted };
}

async function sendEmail({ to, subject, text, html }) {
  const cfg = getGmailConfig();
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
  if (!recipients.length) {
    return { ok: false, mode: 'error', message: 'No email recipients provided' };
  }

  if (!cfg.configured) {
    return {
      ok: true,
      mode: 'demo',
      sentCount: recipients.length,
      message: `Dry-run / Demo delivery logged for ${recipients.length} recipient(s). Configure Gmail App Password in Settings for live SMTP delivery.`
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: { user: cfg.user, pass: cfg.pass }
  });

  const info = await transporter.sendMail({
    from: `"IIC – MLRITM" <${cfg.user}>`,
    to: recipients.join(', '),
    subject,
    text,
    html: html || text.replace(/\n/g, '<br>')
  });

  return {
    ok: true,
    mode: 'live',
    messageId: info.messageId,
    sentCount: recipients.length,
    message: `Sent via Gmail SMTP (${cfg.user}) to ${recipients.length} recipient(s)`
  };
}

async function fetchRecentGmailMessages({ eventOnly = false } = {}) {
  const cfg = getGmailConfig();
  const activationFloor = new Date(`${cfg.activationDate}T00:00:00Z`);

  if (!cfg.configured) {
    const sample = [
      {
        messageId: 'demo-mail-1',
        subject: 'DST-NIDHI PRAYAS Prototype Funding Call — Apply by Dec 28',
        from: 'prayas-support@dst.gov.in',
        to: cfg.user,
        date: '2026-12-05T08:40:00Z',
        snippet: 'Grant-in-aid support up to ₹10 Lakhs for innovative student prototypes...',
        body: 'Grant-in-aid support up to ₹10 Lakhs for converting innovative hardware/software student ideas into working prototypes. Official Link: https://www.nidhi-prayas.org/apply-2026',
        isEvent: true,
        alreadyImported: true,
        eventDetails: {
          category: 'Funding opportunities',
          organizer: 'DST Govt of India',
          registration_deadline: '2026-12-28',
          event_date: '2027-01-10',
          benefits: 'Up to ₹10,00,000 Grant',
          official_url: 'https://www.nidhi-prayas.org/apply-2026'
        }
      },
      {
        messageId: 'demo-mail-2',
        subject: 'AICTE Smart Mobility Ideathon 2026 — Registration Open',
        from: 'innovate@aicte-india.org',
        to: cfg.user,
        date: '2026-12-06T09:15:00Z',
        snippet: 'National ideathon for B.Tech, M.Tech & MBA teams. Deadline: 2026-12-22...',
        body: 'Organized by: AICTE Innovation Cell\nEligibility: B.Tech, M.Tech & MBA students\nRegistration Deadline: 2026-12-22\nEvent Date: 2026-12-27\nPrizes: ₹2,00,000 + National Recognition\nOfficial Registration Link: https://aicte-india.org/smart-mobility-2026',
        isEvent: true,
        alreadyImported: false,
        eventDetails: {
          category: 'Hackathons',
          organizer: 'AICTE Innovation Cell',
          registration_deadline: '2026-12-22',
          event_date: '2026-12-27',
          benefits: '₹2,00,000 + National Recognition',
          official_url: 'https://aicte-india.org/smart-mobility-2026'
        }
      },
      {
        messageId: 'demo-mail-3',
        subject: 'Weekly HODs Coordination Meeting Agenda',
        from: 'hod.cse@mlritm.ac.in',
        to: 'hods@mlritm.ac.in, iic@mlritm.ac.in',
        date: '2026-12-06T11:00:00Z',
        snippet: 'Please share this week’s IIC participation counts with all department HODs...',
        body: 'Dear IIC Coordinator,\nPlease share the department-wise student participation summary with hod.cse@mlritm.ac.in, hod.ece@mlritm.ac.in, hod.csm@mlritm.ac.in.',
        isEvent: false,
        alreadyImported: false
      }
    ];
    return {
      ok: true,
      mode: 'demo',
      user: cfg.user,
      activationDate: cfg.activationDate,
      messages: eventOnly ? sample.filter(m => m.isEvent) : sample
    };
  }

  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false
  });

  const messages = [];
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ since: activationFloor });
      const recentUids = uids.slice(-25).reverse();

      for (const uid of recentUids) {
        const msg = await client.fetchOne(uid, { source: true, envelope: true });
        if (!msg?.source) continue;
        const parsed = await simpleParser(msg.source);
        const receivedAt = parsed.date || msg.envelope?.date || new Date();
        if (receivedAt < activationFloor) continue;

        const subject = parsed.subject || '(No Subject)';
        const textBody = parsed.text || '';
        const isEvent = isOpportunityEmail(subject, textBody);
        if (eventOnly && !isEvent) continue;

        const messageId = parsed.messageId || `imap-${uid}`;
        const imported = Boolean(db.prepare('SELECT id FROM opportunities WHERE source_message_id = ?').get(messageId));
        const eventDetails = isEvent
          ? await extractOpportunity({ subject, text: textBody, sender: parsed.from?.text || '' })
          : null;

        messages.push({
          messageId,
          subject,
          from: parsed.from?.text || '',
          to: parsed.to?.text || cfg.user,
          date: receivedAt.toISOString(),
          snippet: textBody.replace(/\s+/g, ' ').trim().slice(0, 140),
          body: textBody.slice(0, 3500),
          isEvent,
          alreadyImported: imported,
          eventDetails
        });
      }
    } finally {
      lock.release();
    }
    await client.logout();
    return { ok: true, mode: 'live', user: cfg.user, activationDate: cfg.activationDate, messages };
  } catch (err) {
    return { ok: false, mode: 'error', user: cfg.user, error: err.message, messages: [] };
  }
}

async function discoverEmailGroups() {
  const cfg = getGmailConfig();
  if (!cfg.configured) {
    return {
      ok: true,
      mode: 'demo',
      discovered: [
        { email: 'hods@mlritm.ac.in', label: 'All HODs Group (Example)', isHod: true },
        { email: 'hod.cse@mlritm.ac.in', label: 'HOD CSE', isHod: true },
        { email: 'hod.ece@mlritm.ac.in', label: 'HOD ECE', isHod: true },
        { email: 'hod.csm@mlritm.ac.in', label: 'HOD CSM', isHod: true },
        { email: 'hod.eee@mlritm.ac.in', label: 'HOD EEE', isHod: true },
        { email: 'hod.mech@mlritm.ac.in', label: 'HOD MECH', isHod: true },
        { email: 'hod.mba@mlritm.ac.in', label: 'HOD MBA', isHod: true }
      ]
    };
  }

  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false
  });

  const addressMap = new Map();
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ all: true });
      const latest = uids.slice(-60);
      for (const uid of latest) {
        const msg = await client.fetchOne(uid, { envelope: true });
        const allAddrs = [
          ...(msg?.envelope?.from || []),
          ...(msg?.envelope?.to || []),
          ...(msg?.envelope?.cc || [])
        ];
        for (const a of allAddrs) {
          const email = (a.address || '').toLowerCase().trim();
          if (!email || email === cfg.user.toLowerCase()) continue;
          if (email.includes('mlritm.ac.in') || email.includes('hod') || email.includes('group')) {
            if (!addressMap.has(email)) {
              addressMap.set(email, {
                email,
                label: a.name || email,
                isHod: email.includes('hod')
              });
            }
          }
        }
      }
    } finally {
      lock.release();
    }
    await client.logout();
    return { ok: true, mode: 'live', discovered: Array.from(addressMap.values()) };
  } catch (err) {
    return { ok: false, mode: 'error', error: err.message, discovered: [] };
  }
}

module.exports = {
  getGmailConfig,
  getGmailStatus,
  testGmailConnection,
  syncNewGmailOpportunities,
  ingestSimulatedEmail,
  sendEmail,
  fetchRecentGmailMessages,
  discoverEmailGroups
};
