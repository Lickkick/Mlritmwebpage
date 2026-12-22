const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'iic_mlritm.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'hod')),
      department TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organizer TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Competitions',
      description TEXT NOT NULL DEFAULT '',
      eligibility TEXT NOT NULL DEFAULT '',
      registration_deadline TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL DEFAULT '',
      participation_requirements TEXT NOT NULL DEFAULT '',
      benefits TEXT NOT NULL DEFAULT '',
      official_url TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL CHECK(source IN ('gmail', 'linkedin', 'manual')) DEFAULT 'manual',
      source_url TEXT NOT NULL DEFAULT '',
      source_message_id TEXT NOT NULL DEFAULT '',
      source_received_at TEXT NOT NULL DEFAULT '',
      raw_content TEXT NOT NULL DEFAULT '',
      screenshot_path TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected', 'circulated')) DEFAULT 'pending',
      dedup_fingerprint TEXT NOT NULL DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recipient_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      channel TEXT NOT NULL CHECK(channel IN ('email', 'whatsapp', 'telegram')),
      group_type TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      program TEXT NOT NULL DEFAULT '',
      targets_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS circulations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK(channel IN ('email', 'whatsapp', 'telegram')),
      group_ids_json TEXT NOT NULL DEFAULT '[]',
      custom_recipients_json TEXT NOT NULL DEFAULT '[]',
      subject TEXT NOT NULL DEFAULT '',
      message_body TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'approved', 'scheduled', 'sent', 'partial', 'failed', 'paused', 'cancelled')) DEFAULT 'draft',
      mode TEXT NOT NULL DEFAULT 'demo',
      delivery_summary TEXT NOT NULL DEFAULT '',
      approved_by INTEGER,
      approved_at TEXT,
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      roll_number TEXT NOT NULL,
      program TEXT NOT NULL,
      department TEXT NOT NULL,
      year_of_study TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      college_email TEXT NOT NULL,
      participation_type TEXT NOT NULL CHECK(participation_type IN ('Individual', 'Team')),
      team_name TEXT NOT NULL DEFAULT '',
      team_size INTEGER NOT NULL DEFAULT 1,
      faculty_mentor TEXT NOT NULL DEFAULT '',
      achievement_token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS followups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL UNIQUE REFERENCES opportunities(id) ON DELETE CASCADE,
      scheduled_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('scheduled', 'pending_approval', 'approved', 'sent', 'paused', 'cancelled')) DEFAULT 'scheduled',
      email_subject TEXT NOT NULL DEFAULT '',
      email_body TEXT NOT NULL DEFAULT '',
      recipient_count INTEGER NOT NULL DEFAULT 0,
      sent_count INTEGER NOT NULL DEFAULT 0,
      approved_by INTEGER,
      approved_at TEXT,
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS followup_recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      followup_id INTEGER NOT NULL REFERENCES followups(id) ON DELETE CASCADE,
      registration_id INTEGER NOT NULL REFERENCES student_registrations(id) ON DELETE CASCADE,
      student_email TEXT NOT NULL,
      student_name TEXT NOT NULL,
      token TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'sent', 'failed', 'submitted')) DEFAULT 'pending',
      sent_at TEXT,
      reminder_count INTEGER NOT NULL DEFAULT 0,
      last_reminded_at TEXT,
      UNIQUE(followup_id, registration_id)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      registration_id INTEGER NOT NULL UNIQUE REFERENCES student_registrations(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      student_name TEXT NOT NULL,
      roll_number TEXT NOT NULL,
      department TEXT NOT NULL,
      program TEXT NOT NULL,
      year_of_study TEXT NOT NULL DEFAULT '',
      college_email TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      competition_name TEXT NOT NULL,
      organizer TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL DEFAULT '',
      participation_type TEXT NOT NULL DEFAULT 'Individual',
      team_name TEXT NOT NULL DEFAULT '',
      faculty_mentor TEXT NOT NULL DEFAULT '',
      participated TEXT NOT NULL CHECK(participated IN ('Yes', 'No')),
      qualified_next_round TEXT NOT NULL CHECK(qualified_next_round IN ('Yes', 'No')),
      won_award TEXT NOT NULL CHECK(won_award IN ('Yes', 'No')),
      achievement_category TEXT NOT NULL DEFAULT '',
      prize_award TEXT NOT NULL DEFAULT '',
      position TEXT NOT NULL DEFAULT 'Participant',
      project_title TEXT NOT NULL DEFAULT '',
      brief_description TEXT NOT NULL DEFAULT '',
      skills_gained TEXT NOT NULL DEFAULT '',
      challenges_faced TEXT NOT NULL DEFAULT '',
      key_outcomes TEXT NOT NULL DEFAULT '',
      documents_json TEXT NOT NULL DEFAULT '[]',
      allow_edit INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_email TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL DEFAULT '',
      entity_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS opt_outs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_value TEXT NOT NULL,
      channel TEXT NOT NULL CHECK(channel IN ('whatsapp', 'email')),
      reason TEXT NOT NULL DEFAULT 'STOP',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(contact_value, channel)
    );
  `);

  const addCol = (table, colDef) => {
    try {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${colDef};`);
    } catch {
      // Column already exists
    }
  };
  addCol('circulations', 'idempotency_key TEXT');
  addCol('student_registrations', 'dpdp_consent INTEGER NOT NULL DEFAULT 0');
  addCol('student_registrations', 'dpdp_consent_at TEXT');
  try {
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_circ_idempotency ON circulations(idempotency_key) WHERE idempotency_key IS NOT NULL;');
  } catch {
    // Index already exists
  }
}

function seedData() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) return;

  // 1. Seed Users (Super Admin + sample HODs)
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, department)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertUser.run('IIC Coordinator (Super Admin)', 'iic@mlritm.ac.in', hashPassword('IIC@2026'), 'super_admin', null);
  insertUser.run('Dr. Ramesh Babu (HOD - CSE)', 'hod.cse@mlritm.ac.in', hashPassword('HOD@2026'), 'hod', 'CSE');
  insertUser.run('Dr. Kavitha Rao (HOD - ECE)', 'hod.ece@mlritm.ac.in', hashPassword('HOD@2026'), 'hod', 'ECE');

  // 2. Seed Settings
  const defaultSettings = {
    gmail_activation_date: process.env.GMAIL_ACTIVATION_DATE || '2026-12-03',
    gmail_user: process.env.GMAIL_USER || 'iic@mlritm.ac.in',
    gmail_app_password: process.env.GMAIL_APP_PASSWORD || '',
    gmail_imap_host: process.env.GMAIL_IMAP_HOST || 'imap.gmail.com',
    gmail_imap_port: process.env.GMAIL_IMAP_PORT || '993',
    gmail_smtp_host: process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com',
    gmail_smtp_port: process.env.GMAIL_SMTP_PORT || '587',
    whatsapp_cloud_token: process.env.WHATSAPP_CLOUD_TOKEN || '',
    whatsapp_phone_number_id: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    whatsapp_webhook_relay_url: process.env.WHATSAPP_WEBHOOK_RELAY_URL || '',
    telegram_bot_token: process.env.TELEGRAM_BOT_TOKEN || '',
    gemini_api_key: process.env.GEMINI_API_KEY || '',
    openai_api_key: process.env.OPENAI_API_KEY || '',
    app_base_url: process.env.APP_BASE_URL || 'http://localhost:4000'
  };
  const upsertSetting = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO NOTHING
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    upsertSetting.run(k, String(v));
  }

  // 3. Seed Recipient Groups (Email, WhatsApp, Telegram)
  const insertGroup = db.prepare(`
    INSERT INTO recipient_groups (name, channel, group_type, department, program, targets_json, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertGroup.run('All MLRITM HODs Mailing List', 'email', 'hod', 'ALL', 'ALL',
    JSON.stringify(['hod.cse@mlritm.ac.in', 'hod.csm@mlritm.ac.in', 'hod.ece@mlritm.ac.in', 'hod.eee@mlritm.ac.in', 'hod.mech@mlritm.ac.in', 'hod.civil@mlritm.ac.in', 'hod.mba@mlritm.ac.in']),
    'Heads of all Engineering & MBA departments');
  insertGroup.run('CSE & CSM Department Faculty', 'email', 'faculty', 'CSE', 'B.Tech',
    JSON.stringify(['iic.cse@mlritm.ac.in', 'mentors.cse@mlritm.ac.in']),
    'Faculty innovation mentors in CSE & AI/ML');
  insertGroup.run('B.Tech III & IV Year Student List', 'email', 'btech', 'ALL', 'B.Tech',
    JSON.stringify(['btech.2023@mlritm.ac.in', 'btech.2024@mlritm.ac.in']),
    'Pre-final and final year B.Tech student broadcast list');
  insertGroup.run('M.Tech & MBA Innovation Mailing List', 'email', 'mtech', 'ALL', 'M.Tech',
    JSON.stringify(['mtech.students@mlritm.ac.in', 'mba.students@mlritm.ac.in']),
    'Postgraduate students across M.Tech & MBA');

  insertGroup.run('HODs Official WhatsApp Group', 'whatsapp', 'hod', 'ALL', 'ALL',
    JSON.stringify(['+919848011101', '+919848011102']),
    'MLRITM HODs coordination WhatsApp group');
  insertGroup.run('B.Tech CSE / CSM / CSD Innovators', 'whatsapp', 'department', 'CSE', 'B.Tech',
    JSON.stringify(['+919000100001', '+919000100002']),
    'B.Tech computing departments WhatsApp community');
  insertGroup.run('B.Tech ECE / EEE / MECH / CIVIL', 'whatsapp', 'btech', 'ECE', 'B.Tech',
    JSON.stringify(['+919000200001']),
    'Core engineering student WhatsApp broadcast');
  insertGroup.run('M.Tech & MBA IIC Group', 'whatsapp', 'mba', 'MBA', 'MBA',
    JSON.stringify(['+919000300001']),
    'PG & Management innovation group');
  insertGroup.run('IIC Student Coordinators Core', 'whatsapp', 'other_iic', 'ALL', 'ALL',
    JSON.stringify(['+919000400001']),
    'Student council & innovation ambassadors');

  insertGroup.run('MLRITM IIC Official Telegram Channel', 'telegram', 'other_iic', 'ALL', 'ALL',
    JSON.stringify(['@mlritm_iic_opportunities']),
    'Public announcement channel via Telegram Bot API');

  // 4. Seed Sample Opportunities (post Dec 3, 2026)
  const insertOpp = db.prepare(`
    INSERT INTO opportunities (
      title, organizer, category, description, eligibility, registration_deadline, event_date,
      participation_requirements, benefits, official_url, contact_info,
      source, source_url, source_received_at, status, dedup_fingerprint, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Opp 1: Completed yesterday (2026-12-04) -> triggers next-day follow-up queue on 2026-12-05!
  insertOpp.run(
    'Telangana State Innovation Hackathon 2026',
    'T-Hub & TSIC Hyderabad',
    'Hackathons',
    '36-hour state-level innovation sprint solving civic mobility, agri-tech, and clean energy problem statements.',
    'B.Tech & M.Tech students (All branches, 2nd to 4th year)',
    '2026-12-01',
    '2026-12-04',
    'Teams of 2-4 students with faculty mentor endorsement',
    '₹2,50,000 cash pool + T-Hub Pre-Incubation mentorship',
    'https://t-hub.co/programs/innovation-hackathon-2026',
    'events@t-hub.co',
    'gmail',
    '',
    '2026-12-03T09:15:00Z',
    'circulated',
    'telangana state innovation hackathon 2026|t-hub',
    '2026-12-03T10:00:00Z'
  );

  // Opp 2: Circulated upcoming competition (2026-12-15 -> follow-up scheduled 2026-12-16)
  insertOpp.run(
    'Smart India Sustainability Challenge 2026',
    'Ministry of Education Innovation Cell (MIC)',
    'Innovation challenges',
    'National level prototype & business pitch competition focused on zero-waste campus & smart water management.',
    'B.Tech, M.Tech & MBA students across recognized HEIs',
    '2026-12-12',
    '2026-12-15',
    'Individual or Team up to 5 members; pitch deck required',
    '₹1,50,000 Winner Grant + National IIC Recognition Certificate',
    'https://mic.gov.in/sustainability-challenge-2026',
    'mic-challenge@aicte-india.org',
    'gmail',
    '',
    '2026-12-03T14:20:00Z',
    'circulated',
    'smart india sustainability challenge 2026|mic',
    '2026-12-03T15:00:00Z'
  );

  // Opp 3: Approved, ready to circulate
  insertOpp.run(
    'AWS DeepRacer & GenAI Student League',
    'Amazon Web Services India',
    'Competitions',
    'Build reinforcement learning & generative AI applications with AWS credits and compete in regional finals.',
    'All Undergraduate & Postgraduate Engineering students',
    '2026-12-18',
    '2026-12-22',
    'Team of 2-3 students; AWS Skill Builder account',
    '$1,000 AWS Credits + Paid Internship Fast-Track Interviews',
    'https://aws.amazon.com/education/student-league',
    'aws-india-edu@amazon.com',
    'linkedin',
    'https://www.linkedin.com/posts/aws-india_genai-student-league-2026',
    '2026-12-04T11:30:00Z',
    'approved',
    'aws deepracer & genai student league|amazon web services india',
    '2026-12-04T12:10:00Z'
  );

  // Opp 4: Pending in Opportunity Inbox (new Gmail arrival)
  insertOpp.run(
    'DST-NIDHI PRAYAS Prototype Funding Call',
    'Department of Science & Technology, Govt. of India',
    'Funding opportunities',
    'Grant-in-aid support up to ₹10 Lakhs for converting innovative hardware/software student ideas into working prototypes.',
    'Final year B.Tech, M.Tech & recent graduates with faculty advisor',
    '2026-12-28',
    '2027-01-10',
    'Hardware/Software PoC proposal + IIC recommendation',
    'Up to ₹10,00,000 non-dilutive prototype grant',
    'https://www.nidhi-prayas.org/apply-2026',
    'prayas-support@dst.gov.in',
    'gmail',
    '',
    '2026-12-05T08:40:00Z',
    'pending',
    'dst-nidhi prayas prototype funding call|dst',
    null
  );

  // Opp 5: Pending LinkedIn opportunity
  insertOpp.run(
    'Microsoft Imagine Cup India Regional 2027',
    'Microsoft Developer Relations',
    'Hackathons',
    'Global student technology competition empowering student founders to build AI-powered social impact startups.',
    'B.Tech / M.Tech / MBA students aged 18+',
    '2026-12-30',
    '2027-01-18',
    'Team of up to 4 students + 3-minute pitch video',
    '$100,000 Global Grand Prize + Azure Founders Hub Credits',
    'https://imaginecup.microsoft.com/en-us',
    'imaginecup@microsoft.com',
    'linkedin',
    'https://www.linkedin.com/posts/microsoft-india_imaginecup2027',
    '2026-12-05T09:10:00Z',
    'pending',
    'microsoft imagine cup india regional 2027|microsoft',
    null
  );

  // 5. Seed Circulations
  const insertCirc = db.prepare(`
    INSERT INTO circulations (opportunity_id, channel, group_ids_json, custom_recipients_json, subject, message_body, status, mode, delivery_summary, approved_by, approved_at, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCirc.run(1, 'email', JSON.stringify([1, 3]), JSON.stringify([]),
    '[IIC-MLRITM] Telangana State Innovation Hackathon 2026 — Register Now',
    'Dear HODs & Students,\n\nT-Hub & TSIC Hyderabad invite teams for Telangana State Innovation Hackathon 2026.\nSubmit your IIC institutional interest form first: http://localhost:4000/apply/1',
    'sent', 'demo', 'Delivered to 2 mailing groups (Demo mode)', 1, '2026-12-03T10:15:00Z', '2026-12-03T10:16:00Z');
  insertCirc.run(2, 'whatsapp', JSON.stringify([5, 6, 7]), JSON.stringify([]),
    'Smart India Sustainability Challenge 2026',
    '*IIC – MLRITM Opportunity Alert*\n*Smart India Sustainability Challenge 2026* by MIC\nDeadline: 2026-12-12 | Event: 2026-12-15\nRegister IIC Interest: http://localhost:4000/apply/2',
    'sent', 'demo', 'Prepared & logged for 3 WhatsApp groups', 1, '2026-12-03T15:10:00Z', '2026-12-03T15:11:00Z');

  // 6. Seed Student Registrations
  const insertReg = db.prepare(`
    INSERT INTO student_registrations (
      opportunity_id, full_name, roll_number, program, department, year_of_study,
      mobile_number, college_email, participation_type, team_name, team_size, faculty_mentor, achievement_token
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tok1 = 'ach_tsic_23r21a0501';
  const tok2 = 'ach_tsic_23r21a0418';
  const tok3 = 'ach_tsic_24r21a6609';
  const tok4 = 'ach_sisc_23r21a0544';
  const tok5 = 'ach_sisc_24r21e0012';

  insertReg.run(1, 'Aarav Sharma', '23R21A0501', 'B.Tech', 'CSE', '3rd Year', '9876543210', '23r21a0501@mlritm.ac.in', 'Team', 'GridPulse AI', 4, 'Dr. Ramesh Babu', tok1);
  insertReg.run(1, 'Sneha Reddy', '23R21A0418', 'B.Tech', 'ECE', '3rd Year', '9876543211', '23r21a0418@mlritm.ac.in', 'Team', 'VoltSense IoT', 3, 'Dr. Kavitha Rao', tok2);
  insertReg.run(1, 'Karthikeya Varma', '24R21A6609', 'B.Tech', 'CSM', '2nd Year', '9876543212', '24r21a6609@mlritm.ac.in', 'Individual', '', 1, 'Prof. Anitha Devi', tok3);
  insertReg.run(2, 'Divya Sai Sri', '23R21A0544', 'B.Tech', 'CSD', '3rd Year', '9876543213', '23r21a0544@mlritm.ac.in', 'Team', 'EcoHydro', 3, 'Dr. Suresh Kumar', tok4);
  insertReg.run(2, 'Pranav Kulkarni', '24R21E0012', 'MBA', 'MBA', '1st Year', '9876543214', '24r21e0012@mlritm.ac.in', 'Individual', '', 1, 'Dr. Madhavi Latha', tok5);

  // 7. Seed Follow-ups (Opp 1 completed 2026-12-04 -> pending_approval for 2026-12-05; Opp 2 scheduled for 2026-12-16)
  const insertFollowup = db.prepare(`
    INSERT INTO followups (opportunity_id, scheduled_date, status, email_subject, email_body, recipient_count, sent_count)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertFollowup.run(
    1,
    '2026-12-05',
    'pending_approval',
    '[IIC-MLRITM] Post-Competition Achievement Report: Telangana State Innovation Hackathon 2026',
    'Dear {{student_name}},\n\nThank you for registering with IIC - MLRITM for Telangana State Innovation Hackathon 2026 held on 2026-12-04.\nPlease submit your participation outcome, project summary, and certificates using your unique link below:\n{{achievement_link}}\n\nRegards,\nIIC - MLRITM',
    3,
    0
  );
  insertFollowup.run(
    2,
    '2026-12-16',
    'scheduled',
    '[IIC-MLRITM] Post-Competition Achievement Report: Smart India Sustainability Challenge 2026',
    'Dear {{student_name}},\n\nHope your participation in Smart India Sustainability Challenge 2026 on 2026-12-15 went well!\nPlease submit your achievement report and certificates here:\n{{achievement_link}}\n\nRegards,\nIIC - MLRITM',
    2,
    0
  );

  const insertFollowupRecip = db.prepare(`
    INSERT INTO followup_recipients (followup_id, registration_id, student_email, student_name, token, status, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertFollowupRecip.run(1, 1, '23r21a0501@mlritm.ac.in', 'Aarav Sharma', tok1, 'submitted', '2026-12-05T07:00:00Z');
  insertFollowupRecip.run(1, 2, '23r21a0418@mlritm.ac.in', 'Sneha Reddy', tok2, 'submitted', '2026-12-05T07:00:00Z');
  insertFollowupRecip.run(1, 3, '24r21a6609@mlritm.ac.in', 'Karthikeya Varma', tok3, 'pending', null);
  insertFollowupRecip.run(2, 4, '23r21a0544@mlritm.ac.in', 'Divya Sai Sri', tok4, 'pending', null);
  insertFollowupRecip.run(2, 5, '24r21e0012@mlritm.ac.in', 'Pranav Kulkarni', tok5, 'pending', null);

  // 8. Seed Sample Achievements for Opp 1 so Analytics & 18-Column Sheet show live data immediately
  const insertAch = db.prepare(`
    INSERT INTO achievements (
      opportunity_id, registration_id, token, student_name, roll_number, department, program, year_of_study,
      college_email, mobile_number, competition_name, organizer, event_date, participation_type, team_name, faculty_mentor,
      participated, qualified_next_round, won_award, achievement_category, prize_award, position,
      project_title, brief_description, skills_gained, challenges_faced, key_outcomes, documents_json, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertAch.run(
    1, 1, tok1, 'Aarav Sharma', '23R21A0501', 'CSE', 'B.Tech', '3rd Year',
    '23r21a0501@mlritm.ac.in', '9876543210', 'Telangana State Innovation Hackathon 2026', 'T-Hub & TSIC Hyderabad', '2026-12-04', 'Team', 'GridPulse AI', 'Dr. Ramesh Babu',
    'Yes', 'Yes', 'Yes', 'Clean Energy / AI', '₹1,00,000 + T-Hub Incubation Pass', 'First Runner-up',
    'GridPulse Smart Microgrid Load Balancer',
    'Built an edge-AI transformer load forecasting dashboard reducing peak residential feeder losses by 18%.',
    'PyTorch Forecasting, MQTT IoT Telemetry, React Visualization',
    'Integrating noisy smart-meter feeds in real time during the 36-hour sprint',
    'Shortlisted for T-Hub Pre-Incubation Cohort; invited for state utility pilot',
    JSON.stringify([{ field: 'certificate', originalName: 'tsic_runnerup_certificate.pdf', filename: '', mimeType: 'application/pdf', size: 0 }]),
    '2026-12-05T08:15:00Z'
  );

  insertAch.run(
    1, 2, tok2, 'Sneha Reddy', '23R21A0418', 'ECE', 'B.Tech', '3rd Year',
    '23r21a0418@mlritm.ac.in', '9876543211', 'Telangana State Innovation Hackathon 2026', 'T-Hub & TSIC Hyderabad', '2026-12-04', 'Team', 'VoltSense IoT', 'Dr. Kavitha Rao',
    'Yes', 'Yes', 'No', 'Agri-Tech Hardware', 'Finalist Merit Certificate', 'Finalist',
    'VoltSense Solar Irrigation Node',
    'Low-power LoRaWAN soil moisture and pump controller designed for small-holder farms.',
    'ESP32 Firmware, LoRaWAN, Solar MPPT Sizing',
    'Packet loss in long-range field simulation',
    'Reached Top 10 State Finals out of 180 teams',
    JSON.stringify([{ field: 'certificate', originalName: 'tsic_finalist_cert.pdf', filename: '', mimeType: 'application/pdf', size: 0 }]),
    '2026-12-05T08:45:00Z'
  );

  // 9. Seed Audit Log
  db.prepare(`
    INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, details)
    VALUES (1, 'iic@mlritm.ac.in', 'SYSTEM_INITIALIZED', 'system', '0', 'IIC - MLRITM Opportunity Management Portal initialized with activation date 2026-12-03')
  `).run();
}

initSchema();
seedData();

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

function setSetting(key, value) {
  db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(key, String(value ?? ''));
}

function logAudit(user, action, entityType = '', entityId = '', details = '') {
  db.prepare(`
    INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(user?.id || null, user?.email || 'system', action, entityType, String(entityId), details);
}

module.exports = {
  db,
  DATA_DIR,
  UPLOAD_DIR,
  hashPassword,
  verifyPassword,
  getSetting,
  getAllSettings,
  setSetting,
  logAudit
};
