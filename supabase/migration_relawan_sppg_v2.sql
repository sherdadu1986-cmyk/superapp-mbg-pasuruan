-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration v2
-- Module: Data Relawan SPPG (20 Kolom Resmi + Bucket foto-relawan)
-- Execute this SQL script in Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.relawan_sppg (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nama_lengkap VARCHAR(255) NOT NULL,
    nik VARCHAR(50) UNIQUE NOT NULL,
    no_kk VARCHAR(50),
    jenis_kelamin VARCHAR(20),
    tempat_lahir VARCHAR(100),
    tanggal_lahir DATE,
    nama_ibu_kandung VARCHAR(255),
    email VARCHAR(150),
    no_hp VARCHAR(50),
    alamat_domisili TEXT,
    kode_pos VARCHAR(10),
    status_perkawinan VARCHAR(40),
    golongan_darah VARCHAR(20),
    npwp VARCHAR(40),
    pendidikan_terakhir VARCHAR(50),
    divisi_penugasan VARCHAR(100) NOT NULL DEFAULT 'Pengolahan',
    status_keaktifan VARCHAR(50) NOT NULL DEFAULT 'Aktif',
    tanggal_mulai_bekerja DATE,
    no_rekening_bni VARCHAR(50),
    foto_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns safely on existing table
ALTER TABLE public.relawan_sppg
    ADD COLUMN IF NOT EXISTS no_kk VARCHAR(50),
    ADD COLUMN IF NOT EXISTS jenis_kelamin VARCHAR(20),
    ADD COLUMN IF NOT EXISTS nama_ibu_kandung VARCHAR(255),
    ADD COLUMN IF NOT EXISTS alamat_domisili TEXT,
    ADD COLUMN IF NOT EXISTS kode_pos VARCHAR(10),
    ADD COLUMN IF NOT EXISTS status_perkawinan VARCHAR(40),
    ADD COLUMN IF NOT EXISTS golongan_darah VARCHAR(20),
    ADD COLUMN IF NOT EXISTS npwp VARCHAR(40),
    ADD COLUMN IF NOT EXISTS divisi_penugasan VARCHAR(100) DEFAULT 'Pengolahan',
    ADD COLUMN IF NOT EXISTS status_keaktifan VARCHAR(50) DEFAULT 'Aktif',
    ADD COLUMN IF NOT EXISTS tanggal_mulai_bekerja DATE,
    ADD COLUMN IF NOT EXISTS foto_url TEXT;

CREATE INDEX IF NOT EXISTS idx_relawan_nik ON public.relawan_sppg(nik);
CREATE INDEX IF NOT EXISTS idx_relawan_no_kk ON public.relawan_sppg(no_kk);
CREATE INDEX IF NOT EXISTS idx_relawan_divisi_penugasan ON public.relawan_sppg(divisi_penugasan);
CREATE INDEX IF NOT EXISTS idx_relawan_status_keaktifan ON public.relawan_sppg(status_keaktifan);

ALTER TABLE public.relawan_sppg ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'relawan_sppg'
          AND policyname = 'Enable all operations for relawan_sppg'
    ) THEN
        CREATE POLICY "Enable all operations for relawan_sppg"
            ON public.relawan_sppg
            FOR ALL
            TO public
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;

-- Public Storage Bucket: foto-relawan
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'foto-relawan',
    'foto-relawan',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Public read foto-relawan storage'
    ) THEN
        CREATE POLICY "Public read foto-relawan storage"
            ON storage.objects FOR SELECT
            USING (bucket_id = 'foto-relawan');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Public upload foto-relawan storage'
    ) THEN
        CREATE POLICY "Public upload foto-relawan storage"
            ON storage.objects FOR INSERT
            WITH CHECK (bucket_id = 'foto-relawan');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Public update delete foto-relawan storage'
    ) THEN
        CREATE POLICY "Public update delete foto-relawan storage"
            ON storage.objects FOR ALL
            USING (bucket_id = 'foto-relawan')
            WITH CHECK (bucket_id = 'foto-relawan');
    END IF;
END $$;

NOTIFY pgrst, 'reload schema';
