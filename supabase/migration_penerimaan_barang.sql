-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration
-- Module: Penerimaan Barang Harian (Gudang & Bahan Baku SPPG)
-- Execute this SQL script in Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Table: public.penerimaan_barang
CREATE TABLE IF NOT EXISTS public.penerimaan_barang (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tanggal_terima DATE NOT NULL DEFAULT CURRENT_DATE,
  waktu_terima VARCHAR(10) NOT NULL DEFAULT '00:00',
  kode_transaksi VARCHAR(60) NOT NULL,
  supplier VARCHAR(255) NOT NULL,
  penerima_pic VARCHAR(255) NOT NULL,
  kategori VARCHAR(120) NOT NULL,
  nama_barang VARCHAR(255) NOT NULL,
  jumlah NUMERIC(12, 2) NOT NULL DEFAULT 0,
  satuan VARCHAR(30) NOT NULL,
  kondisi VARCHAR(60) NOT NULL DEFAULT 'Layak / Segar',
  catatan TEXT,
  foto_bukti_url TEXT
);

-- Indexes for daily grouping, category, and transaction code
CREATE INDEX IF NOT EXISTS idx_penerimaan_barang_tanggal
  ON public.penerimaan_barang(tanggal_terima DESC);

CREATE INDEX IF NOT EXISTS idx_penerimaan_barang_kategori
  ON public.penerimaan_barang(kategori);

CREATE INDEX IF NOT EXISTS idx_penerimaan_barang_kode
  ON public.penerimaan_barang(kode_transaksi);

CREATE INDEX IF NOT EXISTS idx_penerimaan_barang_created_at
  ON public.penerimaan_barang(created_at DESC);

-- Enable RLS & operational public policies
ALTER TABLE public.penerimaan_barang ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'penerimaan_barang'
      AND policyname = 'Allow public SELECT on penerimaan_barang'
  ) THEN
    CREATE POLICY "Allow public SELECT on penerimaan_barang"
      ON public.penerimaan_barang FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'penerimaan_barang'
      AND policyname = 'Allow public INSERT on penerimaan_barang'
  ) THEN
    CREATE POLICY "Allow public INSERT on penerimaan_barang"
      ON public.penerimaan_barang FOR INSERT WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'penerimaan_barang'
      AND policyname = 'Allow public UPDATE on penerimaan_barang'
  ) THEN
    CREATE POLICY "Allow public UPDATE on penerimaan_barang"
      ON public.penerimaan_barang FOR UPDATE USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'penerimaan_barang'
      AND policyname = 'Allow public DELETE on penerimaan_barang'
  ) THEN
    CREATE POLICY "Allow public DELETE on penerimaan_barang"
      ON public.penerimaan_barang FOR DELETE USING (true);
  END IF;
END $$;

-- 2. Public Storage Bucket: penerimaan-barang
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'penerimaan-barang',
  'penerimaan-barang',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- Storage RLS Policies for bucket penerimaan-barang
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read penerimaan-barang storage'
  ) THEN
    CREATE POLICY "Public read penerimaan-barang storage"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'penerimaan-barang');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public upload penerimaan-barang storage'
  ) THEN
    CREATE POLICY "Public upload penerimaan-barang storage"
      ON storage.objects
      FOR INSERT
      WITH CHECK (bucket_id = 'penerimaan-barang');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public update penerimaan-barang storage'
  ) THEN
    CREATE POLICY "Public update penerimaan-barang storage"
      ON storage.objects
      FOR UPDATE
      USING (bucket_id = 'penerimaan-barang');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public delete penerimaan-barang storage'
  ) THEN
    CREATE POLICY "Public delete penerimaan-barang storage"
      ON storage.objects
      FOR DELETE
      USING (bucket_id = 'penerimaan-barang');
  END IF;
END $$;

-- Enable Supabase Realtime
ALTER TABLE public.penerimaan_barang REPLICA IDENTITY FULL;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.penerimaan_barang;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

NOTIFY pgrst, 'reload schema';
