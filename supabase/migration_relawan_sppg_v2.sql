-- ============================================================
-- BGN (Badan Gizi Nasional) Super App Schema Migration v2
-- Module: Data Relawan SPPG (4-Bagian Biodata + Form Mandiri)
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
    alamat TEXT,
    kode_pos VARCHAR(10),
    status_perkawinan VARCHAR(40),
    golongan_darah VARCHAR(20),
    npwp VARCHAR(40),
    pendidikan_terakhir VARCHAR(50),
    divisi VARCHAR(100) NOT NULL DEFAULT 'Pengolahan',
    status VARCHAR(50) NOT NULL DEFAULT 'Aktif',
    mulai_bekerja DATE,
    no_bpjstk VARCHAR(50),
    no_rekening_bni VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add 4-section biodata columns safely if table already exists
ALTER TABLE public.relawan_sppg
    ADD COLUMN IF NOT EXISTS no_kk VARCHAR(50),
    ADD COLUMN IF NOT EXISTS jenis_kelamin VARCHAR(20),
    ADD COLUMN IF NOT EXISTS nama_ibu_kandung VARCHAR(255),
    ADD COLUMN IF NOT EXISTS kode_pos VARCHAR(10),
    ADD COLUMN IF NOT EXISTS status_perkawinan VARCHAR(40),
    ADD COLUMN IF NOT EXISTS golongan_darah VARCHAR(20),
    ADD COLUMN IF NOT EXISTS npwp VARCHAR(40);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_relawan_nik ON public.relawan_sppg(nik);
CREATE INDEX IF NOT EXISTS idx_relawan_no_kk ON public.relawan_sppg(no_kk);
CREATE INDEX IF NOT EXISTS idx_relawan_divisi ON public.relawan_sppg(divisi);
CREATE INDEX IF NOT EXISTS idx_relawan_status ON public.relawan_sppg(status);

-- Permissive RLS for Admin + Self-Service Form (/daftar-relawan)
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

-- Opsional: jalankan baris di bawah jika ingin mengosongkan data relawan lama ke 0 baris
-- TRUNCATE TABLE public.relawan_sppg RESTART IDENTITY;

NOTIFY pgrst, 'reload schema';
