-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration
-- Module: Draft & Multi-Stage Publish Workflow for Arsip Menu Gizi
-- Execute this SQL script in Supabase SQL Editor.
-- ============================================================

ALTER TABLE public.arsip_menu_gizi
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'published';

ALTER TABLE public.arsip_menu_gizi
  ADD COLUMN IF NOT EXISTS draft_payload JSONB DEFAULT NULL;

ALTER TABLE public.arsip_menu_gizi
  ALTER COLUMN poster_url SET DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_arsip_menu_gizi_status
  ON public.arsip_menu_gizi(status);

UPDATE public.arsip_menu_gizi
SET status = 'published'
WHERE status IS NULL;
