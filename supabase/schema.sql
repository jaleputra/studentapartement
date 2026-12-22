-- ============================================================================
-- Student Apartment - Supabase PostgreSQL Schema & RLS Policies (Real / Clean)
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabel Profil Pengguna (profiles) untuk Auth Google & Role Management
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('super_admin', 'admin', 'finance', 'ob', 'customer')),
  phone TEXT DEFAULT '',
  updated_by UUID,
  role_assigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Penyesuaian constraint & kolom jika tabel profiles sudah dibuat sebelumnya
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('super_admin', 'admin', 'finance', 'ob', 'customer'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_by UUID;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role_assigned_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash TEXT DEFAULT '';
UPDATE public.profiles SET role = 'super_admin' WHERE LOWER(email) = 'jaleputra69@gmail.com';

-- Trigger otomatis saat akun baru mendaftar:
-- jaleputra69@gmail.com = super_admin, akun lainnya = customer
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  assigned_role TEXT;
BEGIN
  IF LOWER(COALESCE(NEW.email, '')) = 'jaleputra69@gmail.com' THEN
    assigned_role := 'super_admin';
  ELSE
    assigned_role := 'customer';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    assigned_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Tabel Kamar (rooms)
CREATE TABLE IF NOT EXISTS public.rooms (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  floor INTEGER NOT NULL DEFAULT 1,
  type TEXT NOT NULL CHECK (type IN ('ac', 'kipas')),
  status TEXT NOT NULL DEFAULT 'tersedia' CHECK (status IN ('tersedia', 'terisi', 'maintenance')),
  rental_mode TEXT NOT NULL DEFAULT 'campuran' CHECK (rental_mode IN ('harian', 'bulanan', 'campuran')),
  gender TEXT NOT NULL DEFAULT 'campur' CHECK (gender IN ('putra', 'putri', 'campur')),
  facilities TEXT DEFAULT '',
  custom_daily_price NUMERIC(12, 2),
  custom_daily_next_price NUMERIC(12, 2),
  custom_monthly_price NUMERIC(12, 2),
  current_resident_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS facilities TEXT DEFAULT '';
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS rental_mode TEXT NOT NULL DEFAULT 'campuran';
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'campur';
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS custom_daily_price NUMERIC(12, 2);
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS custom_daily_next_price NUMERIC(12, 2);
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS custom_monthly_price NUMERIC(12, 2);

-- 2b. Tabel Pengaturan Asrama (dorm_settings) untuk Harga, Jumlah Kamar per Lantai, & Fasilitas
CREATE TABLE IF NOT EXISTS public.dorm_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  dorm_name TEXT NOT NULL DEFAULT 'Student Apartment',
  floors_count INTEGER NOT NULL DEFAULT 2,
  rooms_per_floor INTEGER NOT NULL DEFAULT 6,
  floor_counts JSONB NOT NULL DEFAULT '[6, 6]'::jsonb,
  floor_rental_types JSONB NOT NULL DEFAULT '["harian", "bulanan"]'::jsonb,
  daily_kipas_first_day NUMERIC(12, 2) NOT NULL DEFAULT 75000,
  daily_kipas_next_day NUMERIC(12, 2) NOT NULL DEFAULT 50000,
  daily_ac_first_day NUMERIC(12, 2) NOT NULL DEFAULT 150000,
  daily_ac_next_day NUMERIC(12, 2) NOT NULL DEFAULT 100000,
  monthly_kipas_rate NUMERIC(12, 2) NOT NULL DEFAULT 400000,
  monthly_ac_single_rate NUMERIC(12, 2) NOT NULL DEFAULT 1000000,
  monthly_ac_per_person_rate NUMERIC(12, 2) NOT NULL DEFAULT 600000,
  facilities_kipas TEXT NOT NULL DEFAULT 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi',
  facilities_ac TEXT NOT NULL DEFAULT 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam',
  qris_merchant_name TEXT NOT NULL DEFAULT 'Student Apartment QRIS',
  qris_image_url TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '/images/logo-takumi.svg',
  hero_image_url TEXT NOT NULL DEFAULT '/images/hero-apartment.jpg',
  gallery_room_image_url TEXT NOT NULL DEFAULT '/images/room-ac.jpg',
  gallery_lounge_image_url TEXT NOT NULL DEFAULT '/images/lounge-study.jpg',
  address TEXT NOT NULL DEFAULT 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis',
  partners JSONB NOT NULL DEFAULT '[]'::jsonb,
  home_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS floor_counts JSONB NOT NULL DEFAULT '[6, 6]'::jsonb;
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS floor_rental_types JSONB NOT NULL DEFAULT '["harian", "bulanan"]'::jsonb;
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS hero_image_url TEXT NOT NULL DEFAULT '/images/hero-apartment.jpg';
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS gallery_room_image_url TEXT NOT NULL DEFAULT '/images/room-ac.jpg';
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS gallery_lounge_image_url TEXT NOT NULL DEFAULT '/images/lounge-study.jpg';
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis';
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS partners JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS home_content JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS qris_image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.dorm_settings ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '/images/logo-takumi.svg';
ALTER TABLE public.residents ADD COLUMN IF NOT EXISTS occupant_category TEXT NOT NULL DEFAULT 'Mahasiswa';
ALTER TABLE public.residents ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'putra';
ALTER TABLE public.residents ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS occupant_category TEXT NOT NULL DEFAULT 'Mahasiswa';
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'putra';
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS user_email TEXT DEFAULT '';
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS additional_occupants JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 3. Tabel Penghuni (residents)
CREATE TABLE IF NOT EXISTS public.residents (
  id TEXT PRIMARY KEY,
  user_id UUID,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  identity_number TEXT NOT NULL,
  occupant_category TEXT NOT NULL DEFAULT 'Mahasiswa',
  rental_type TEXT NOT NULL CHECK (rental_type IN ('harian', 'bulanan')),
  room_id TEXT REFERENCES public.rooms(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Reservasi (reservations)
CREATE TABLE IF NOT EXISTS public.reservations (
  id TEXT PRIMARY KEY,
  qr_token TEXT,
  resident_id TEXT REFERENCES public.residents(id) ON DELETE CASCADE,
  user_id UUID,
  user_email TEXT DEFAULT '',
  resident_name TEXT NOT NULL,
  occupant_category TEXT NOT NULL DEFAULT 'Mahasiswa',
  room_id TEXT REFERENCES public.rooms(id) ON DELETE SET NULL,
  room_type TEXT NOT NULL,
  rental_type TEXT NOT NULL CHECK (rental_type IN ('harian', 'bulanan')),
  occupants INTEGER NOT NULL DEFAULT 1 CHECK (occupants BETWEEN 1 AND 2),
  additional_occupants JSONB NOT NULL DEFAULT '[]'::jsonb,
  check_in_date TEXT NOT NULL,
  check_out_date TEXT NOT NULL,
  check_in_time TEXT DEFAULT '14:00 WIB',
  check_out_time TEXT DEFAULT '12:00 WIB',
  duration_days INTEGER NOT NULL DEFAULT 1,
  duration_months INTEGER NOT NULL DEFAULT 0,
  total_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'menunggu_pembayaran',
  status TEXT NOT NULL DEFAULT 'menunggu_pembayaran',
  smart_door_pin TEXT,
  checkout_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  notice_days_before_checkout INTEGER,
  extra_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  billing_settled BOOLEAN NOT NULL DEFAULT FALSE,
  room_cleaned BOOLEAN NOT NULL DEFAULT FALSE,
  checkout_scope TEXT DEFAULT 'all',
  checked_out_guests JSONB NOT NULL DEFAULT '[]'::jsonb,
  cancel_reason TEXT,
  checked_in_at TIMESTAMPTZ,
  checkout_requested_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Pembayaran (payments)
CREATE TABLE IF NOT EXISTS public.payments (
  id TEXT PRIMARY KEY,
  reservation_id TEXT REFERENCES public.reservations(id) ON DELETE CASCADE,
  resident_name TEXT NOT NULL,
  room_id TEXT,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  method TEXT NOT NULL DEFAULT 'QRIS / Transfer Bank',
  status TEXT NOT NULL DEFAULT 'menunggu_verifikasi',
  proof_url TEXT DEFAULT '',
  proof_name TEXT DEFAULT '',
  verified_by TEXT DEFAULT '',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

-- 6. Tabel Tugas OB / Housekeeping (ob_tasks)
CREATE TABLE IF NOT EXISTS public.ob_tasks (
  id TEXT PRIMARY KEY,
  room_id TEXT REFERENCES public.rooms(id) ON DELETE CASCADE,
  reservation_id TEXT REFERENCES public.reservations(id) ON DELETE SET NULL,
  rental_type TEXT NOT NULL DEFAULT 'harian',
  type TEXT NOT NULL,
  checkout_scope TEXT DEFAULT 'all',
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'belum_dikerjakan',
  checklist JSONB NOT NULL DEFAULT '{"inventaris":false,"fasilitas":false,"kebersihan":false}'::jsonb,
  damage_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Tabel Log Aktivitas (activities)
CREATE TABLE IF NOT EXISTS public.activities (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  action TEXT NOT NULL,
  time TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'info',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Tabel Pengeluaran Asrama (expenses)
CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Operasional',
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  proof_name TEXT DEFAULT '',
  proof_url TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index untuk performa query
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_residents_room_id ON public.residents(room_id);
CREATE INDEX IF NOT EXISTS idx_residents_user_id ON public.residents(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_resident_id ON public.reservations(resident_id);
CREATE INDEX IF NOT EXISTS idx_reservations_user_id ON public.reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_room_id ON public.reservations(room_id);
CREATE INDEX IF NOT EXISTS idx_payments_reservation_id ON public.payments(reservation_id);
CREATE INDEX IF NOT EXISTS idx_ob_tasks_room_id ON public.ob_tasks(room_id);
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON public.activities(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);

-- ============================================================================
-- Row Level Security (RLS) & Permissions untuk CRUD via Publishable/Anon Key
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dorm_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ob_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.profiles TO anon, authenticated;
GRANT ALL ON TABLE public.dorm_settings TO anon, authenticated;
GRANT ALL ON TABLE public.rooms TO anon, authenticated;
GRANT ALL ON TABLE public.residents TO anon, authenticated;
GRANT ALL ON TABLE public.reservations TO anon, authenticated;
GRANT ALL ON TABLE public.payments TO anon, authenticated;
GRANT ALL ON TABLE public.ob_tasks TO anon, authenticated;
GRANT ALL ON TABLE public.activities TO anon, authenticated;
GRANT ALL ON TABLE public.expenses TO anon, authenticated;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['profiles', 'dorm_settings', 'rooms', 'residents', 'reservations', 'payments', 'ob_tasks', 'activities', 'expenses']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow full CRUD for anon and authenticated" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "Allow full CRUD for anon and authenticated" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
      tbl
    );
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
