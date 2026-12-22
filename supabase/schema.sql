-- IIC - MLRITM Opportunity Management Portal
-- PostgreSQL / Supabase Production Schema (with Row-Level Security & Indexes)
-- Paste into Supabase SQL Editor or execute with psql $DATABASE_URL -f supabase/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'hod')),
  department TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS opportunities (
  id BIGSERIAL PRIMARY KEY,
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
  source TEXT NOT NULL CHECK (source IN ('gmail', 'linkedin', 'manual')) DEFAULT 'manual',
  source_url TEXT NOT NULL DEFAULT '',
  source_message_id TEXT NOT NULL DEFAULT '',
  source_received_at TEXT NOT NULL DEFAULT '',
  raw_content TEXT NOT NULL DEFAULT '',
  screenshot_path TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'circulated')) DEFAULT 'pending',
  dedup_fingerprint TEXT NOT NULL DEFAULT '',
  reviewed_by BIGINT REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipient_groups (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'telegram')),
  group_type TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  program TEXT NOT NULL DEFAULT '',
  targets_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS circulations (
  id BIGSERIAL PRIMARY KEY,
  opportunity_id BIGINT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'telegram')),
  group_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_recipients_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  subject TEXT NOT NULL DEFAULT '',
  message_body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'scheduled', 'sent', 'partial', 'failed', 'paused', 'cancelled')) DEFAULT 'draft',
  mode TEXT NOT NULL DEFAULT 'demo',
  delivery_summary TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT UNIQUE,
  approved_by BIGINT REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_registrations (
  id BIGSERIAL PRIMARY KEY,
  opportunity_id BIGINT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  program TEXT NOT NULL,
  department TEXT NOT NULL,
  year_of_study TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  college_email TEXT NOT NULL,
  participation_type TEXT NOT NULL CHECK (participation_type IN ('Individual', 'Team')),
  team_name TEXT NOT NULL DEFAULT '',
  team_size INTEGER NOT NULL DEFAULT 1,
  faculty_mentor TEXT NOT NULL DEFAULT '',
  achievement_token TEXT NOT NULL UNIQUE,
  dpdp_consent BOOLEAN NOT NULL DEFAULT FALSE,
  dpdp_consent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followups (
  id BIGSERIAL PRIMARY KEY,
  opportunity_id BIGINT NOT NULL UNIQUE REFERENCES opportunities(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'pending_approval', 'approved', 'sent', 'paused', 'cancelled')) DEFAULT 'scheduled',
  email_subject TEXT NOT NULL DEFAULT '',
  email_body TEXT NOT NULL DEFAULT '',
  recipient_count INTEGER NOT NULL DEFAULT 0,
  sent_count INTEGER NOT NULL DEFAULT 0,
  approved_by BIGINT REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followup_recipients (
  id BIGSERIAL PRIMARY KEY,
  followup_id BIGINT NOT NULL REFERENCES followups(id) ON DELETE CASCADE,
  registration_id BIGINT NOT NULL REFERENCES student_registrations(id) ON DELETE CASCADE,
  student_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  token TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'submitted')) DEFAULT 'pending',
  sent_at TIMESTAMPTZ,
  reminder_count INTEGER NOT NULL DEFAULT 0,
  last_reminded_at TIMESTAMPTZ,
  UNIQUE(followup_id, registration_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id BIGSERIAL PRIMARY KEY,
  opportunity_id BIGINT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  registration_id BIGINT NOT NULL UNIQUE REFERENCES student_registrations(id) ON DELETE CASCADE,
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
  participated TEXT NOT NULL CHECK (participated IN ('Yes', 'No')),
  qualified_next_round TEXT NOT NULL CHECK (qualified_next_round IN ('Yes', 'No')),
  won_award TEXT NOT NULL CHECK (won_award IN ('Yes', 'No')),
  achievement_category TEXT NOT NULL DEFAULT '',
  prize_award TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT 'Participant',
  project_title TEXT NOT NULL DEFAULT '',
  brief_description TEXT NOT NULL DEFAULT '',
  skills_gained TEXT NOT NULL DEFAULT '',
  challenges_faced TEXT NOT NULL DEFAULT '',
  key_outcomes TEXT NOT NULL DEFAULT '',
  documents_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  allow_edit BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS opt_outs (
  id BIGSERIAL PRIMARY KEY,
  contact_value TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  reason TEXT NOT NULL DEFAULT 'STOP',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(contact_value, channel)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT,
  user_email TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_opp_status ON opportunities(status);
CREATE INDEX IF NOT EXISTS idx_reg_opp_dept ON student_registrations(opportunity_id, department);
CREATE INDEX IF NOT EXISTS idx_ach_opp_dept ON achievements(opportunity_id, department);
CREATE INDEX IF NOT EXISTS idx_circ_created ON circulations(created_at DESC);

-- Enable Row-Level Security (RLS) so direct Supabase PostgREST access is locked by default
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE circulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE opt_outs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
