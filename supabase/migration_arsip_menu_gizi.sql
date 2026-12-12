-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration
-- Module: Arsip Dokumentasi Menu Gizi & Sync Beranda Real-Time
-- Execute this SQL script in Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Table: public.arsip_menu_gizi
CREATE TABLE IF NOT EXISTS public.arsip_menu_gizi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tanggal_menu DATE NOT NULL UNIQUE,
  hari_tanggal_label VARCHAR(100) NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  porsi_kecil JSONB NOT NULL DEFAULT '{}'::jsonb,
  porsi_besar JSONB NOT NULL DEFAULT '{}'::jsonb,
  poster_url TEXT NOT NULL DEFAULT '',
  caption_wa TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'published',
  draft_payload JSONB DEFAULT NULL
);

-- Indexes for sorting & today lookup
CREATE INDEX IF NOT EXISTS idx_arsip_menu_gizi_status
  ON public.arsip_menu_gizi(status);
CREATE INDEX IF NOT EXISTS idx_arsip_menu_gizi_tanggal
  ON public.arsip_menu_gizi(tanggal_menu DESC);

CREATE INDEX IF NOT EXISTS idx_arsip_menu_gizi_created_at
  ON public.arsip_menu_gizi(created_at DESC);

-- Enable RLS & operational public policies
ALTER TABLE public.arsip_menu_gizi ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'arsip_menu_gizi'
      AND policyname = 'Allow public SELECT on arsip_menu_gizi'
  ) THEN
    CREATE POLICY "Allow public SELECT on arsip_menu_gizi"
      ON public.arsip_menu_gizi FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'arsip_menu_gizi'
      AND policyname = 'Allow public INSERT on arsip_menu_gizi'
  ) THEN
    CREATE POLICY "Allow public INSERT on arsip_menu_gizi"
      ON public.arsip_menu_gizi FOR INSERT WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'arsip_menu_gizi'
      AND policyname = 'Allow public UPDATE on arsip_menu_gizi'
  ) THEN
    CREATE POLICY "Allow public UPDATE on arsip_menu_gizi"
      ON public.arsip_menu_gizi FOR UPDATE USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'arsip_menu_gizi'
      AND policyname = 'Allow public DELETE on arsip_menu_gizi'
  ) THEN
    CREATE POLICY "Allow public DELETE on arsip_menu_gizi"
      ON public.arsip_menu_gizi FOR DELETE USING (true);
  END IF;
END $$;

-- 2. Public Storage Bucket: pamflet-menu
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pamflet-menu',
  'pamflet-menu',
  true,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Storage RLS Policies for bucket pamflet-menu
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read pamflet-menu storage'
  ) THEN
    CREATE POLICY "Public read pamflet-menu storage"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'pamflet-menu');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public upload pamflet-menu storage'
  ) THEN
    CREATE POLICY "Public upload pamflet-menu storage"
      ON storage.objects
      FOR INSERT
      WITH CHECK (bucket_id = 'pamflet-menu');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public update pamflet-menu storage'
  ) THEN
    CREATE POLICY "Public update pamflet-menu storage"
      ON storage.objects
      FOR UPDATE
      USING (bucket_id = 'pamflet-menu');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public delete pamflet-menu storage'
  ) THEN
    CREATE POLICY "Public delete pamflet-menu storage"
      ON storage.objects
      FOR DELETE
      USING (bucket_id = 'pamflet-menu');
  END IF;
END $$;

-- Enable Supabase Realtime
ALTER TABLE public.arsip_menu_gizi REPLICA IDENTITY FULL;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.arsip_menu_gizi;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

NOTIFY pgrst, 'reload schema';
