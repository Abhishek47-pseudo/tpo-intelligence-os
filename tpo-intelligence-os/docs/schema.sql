-- ============================================================
-- TPO Intelligence OS — Supabase Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- User Profiles Table (Roles: admin, tpo, student, etc.)
-- ============================================================
CREATE TABLE IF NOT EXISTS user_profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  role        TEXT DEFAULT 'tpo' CHECK (role IN ('tpo', 'admin', 'student', 'recruiter')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to auto-create a profile when a new user registers
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name, role)
  VALUES (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'name',
    COALESCE(new.raw_user_meta_data->>'role', 'tpo')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if it exists to avoid errors on re-run
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ============================================================
-- Students Table
-- ============================================================
CREATE TABLE IF NOT EXISTS students (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          TEXT NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  branch        TEXT,
  cgpa          NUMERIC(4, 2),
  graduation_year INT,
  skills        TEXT,
  vector_indexed BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Placement Drives Table
-- ============================================================
CREATE TABLE IF NOT EXISTS placement_drives (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_name      TEXT NOT NULL,
  role              TEXT NOT NULL,
  job_description   TEXT,
  recruiter_name    TEXT,
  recruiter_email   TEXT,
  status            TEXT DEFAULT 'pending'
                    CHECK (status IN ('pending','matched','approved','contacted','closed')),
  trust_score       NUMERIC(5,1),
  due_diligence     JSONB,
  matched_count     INT DEFAULT 0,
  approved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Matched Candidates (join table)
-- ============================================================
CREATE TABLE IF NOT EXISTS matched_candidates (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  drive_id    UUID REFERENCES placement_drives(id) ON DELETE CASCADE,
  student_id  UUID REFERENCES students(id) ON DELETE CASCADE,
  match_score NUMERIC(5,1),
  metadata    JSONB,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(drive_id, student_id)
);

-- ============================================================
-- Row-Level Security (RLS)
-- ============================================================
ALTER TABLE students          ENABLE ROW LEVEL SECURITY;
ALTER TABLE placement_drives  ENABLE ROW LEVEL SECURITY;
ALTER TABLE matched_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles      ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS, so backend (service key) works fine.
-- Authenticated users can read/write their own college's data.
-- For multi-college: add college_id FK and filter by auth.uid() claims.

CREATE POLICY "authenticated_all" ON students          FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON placement_drives  FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON matched_candidates FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON user_profiles      FOR ALL TO authenticated USING (true);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_drives_status     ON placement_drives(status);
CREATE INDEX IF NOT EXISTS idx_drives_created    ON placement_drives(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_name     ON students(name);
CREATE INDEX IF NOT EXISTS idx_matched_drive     ON matched_candidates(drive_id);
