-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration
-- Module: Portal Kader 3B (Pra-Verifikasi Cloud Staging)
-- Table: public.kader_3b_staging (terpisah dari tabel Master)
-- Execute this SQL script in Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Create staging table for Kader Posyandu 3B
CREATE TABLE IF NOT EXISTS public.kader_3b_staging (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  posyandu text NOT NULL,
  nama_lengkap text,
  tanggal_lahir text,
  gender text,
  type text DEFAULT 'nik',
  identity_code text,
  kategori text DEFAULT '3B',
  sub_kategori text,
  hpht text,
  nama_ibu text,
  jenis_identitas_ibu text DEFAULT 'nik',
  nik_ibu text,
  nama_anak text,
  jenis_identitas_anak text DEFAULT 'nik',
  nik_anak text,
  tgl_lahir_anak text,
  status_master text DEFAULT 'draft',
  master_synced_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Ensure columns exist if table was created earlier
ALTER TABLE public.kader_3b_staging
  ADD COLUMN IF NOT EXISTS status_master text DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS master_synced_at timestamptz;

-- 2. Indexes for fast Posyandu & sub-kategori queries
CREATE INDEX IF NOT EXISTS idx_kader_3b_staging_posyandu
  ON public.kader_3b_staging(posyandu);

CREATE INDEX IF NOT EXISTS idx_kader_3b_staging_sub_kategori
  ON public.kader_3b_staging(posyandu, sub_kategori);

CREATE INDEX IF NOT EXISTS idx_kader_3b_staging_identity_code
  ON public.kader_3b_staging(identity_code);

-- 3. Auto-update updated_at timestamp on UPDATE
CREATE OR REPLACE FUNCTION public.set_kader_3b_staging_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_kader_3b_staging_updated_at ON public.kader_3b_staging;
CREATE TRIGGER trg_kader_3b_staging_updated_at
  BEFORE UPDATE ON public.kader_3b_staging
  FOR EACH ROW
  EXECUTE FUNCTION public.set_kader_3b_staging_updated_at();

-- 4. Enable Row Level Security (RLS) & full operational access policies
ALTER TABLE public.kader_3b_staging ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kader_3b_staging'
      AND policyname = 'Allow public SELECT on kader_3b_staging'
  ) THEN
    CREATE POLICY "Allow public SELECT on kader_3b_staging"
      ON public.kader_3b_staging
      FOR SELECT
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kader_3b_staging'
      AND policyname = 'Allow public INSERT on kader_3b_staging'
  ) THEN
    CREATE POLICY "Allow public INSERT on kader_3b_staging"
      ON public.kader_3b_staging
      FOR INSERT
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kader_3b_staging'
      AND policyname = 'Allow public UPDATE on kader_3b_staging'
  ) THEN
    CREATE POLICY "Allow public UPDATE on kader_3b_staging"
      ON public.kader_3b_staging
      FOR UPDATE
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'kader_3b_staging'
      AND policyname = 'Allow public DELETE on kader_3b_staging'
  ) THEN
    CREATE POLICY "Allow public DELETE on kader_3b_staging"
      ON public.kader_3b_staging
      FOR DELETE
      USING (true);
  END IF;
END $$;

-- 5. Enable Supabase Realtime sync for kader_3b_staging
ALTER TABLE public.kader_3b_staging REPLICA IDENTITY FULL;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.kader_3b_staging;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
