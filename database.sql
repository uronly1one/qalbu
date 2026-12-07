-- SKEMA DATABASE SUPABASE QALBU APP v1.3
-- Jalankan di Supabase SQL Editor -> New Query -> Run

-- 1. Tabel Pengguna (Registrasi & Login WA + PIN 4 Angka + Foto Profil)
create table if not exists public.qalbu_users (
  id uuid default gen_random_uuid() primary key,
  wa text unique not null,
  full_name text not null,
  pin text not null,
  avatar_url text default '',
  created_at timestamptz default now()
);

-- Tambahkan kolom jika tabel sudah ada dari versi sebelumnya
alter table public.qalbu_users add column if not exists wa text;
alter table public.qalbu_users add column if not exists pin text;
alter table public.qalbu_users add column if not exists avatar_url text default '';

-- 2. Tabel Kegiatan Komunitas Ramadhan
create table if not exists public.qalbu_events (
  id uuid default gen_random_uuid() primary key,
  day_label text not null,
  title text not null,
  event_time text not null,
  location text not null,
  is_done boolean default false,
  created_at timestamptz default now()
);

-- 3. Tabel Ceklis Amalan Harian (Mutaba'ah)
create table if not exists public.qalbu_habits (
  id uuid default gen_random_uuid() primary key,
  user_wa text not null,
  habit_date date default current_date,
  title text not null,
  icon text default '🕌',
  is_completed boolean default false,
  created_at timestamptz default now()
);

alter table public.qalbu_habits add column if not exists user_wa text;

-- 4. Tabel Infaq / Patungan Bukber Komunitas
create table if not exists public.qalbu_donations (
  id uuid default gen_random_uuid() primary key,
  donor_name text not null,
  amount numeric not null,
  note text,
  created_at timestamptz default now()
);

-- 5. Tabel Chat Komunitas (Realtime)
create table if not exists public.qalbu_messages (
  id uuid default gen_random_uuid() primary key,
  sender_wa text not null,
  sender_name text not null,
  sender_avatar text default '',
  room text default 'komunitas',
  message_text text not null,
  created_at timestamptz default now()
);

-- RLS Policies
alter table public.qalbu_users enable row level security;
alter table public.qalbu_events enable row level security;
alter table public.qalbu_habits enable row level security;
alter table public.qalbu_donations enable row level security;
alter table public.qalbu_messages enable row level security;

drop policy if exists "Public users" on public.qalbu_users;
create policy "Public users" on public.qalbu_users for all using (true) with check (true);

drop policy if exists "Public events" on public.qalbu_events;
create policy "Public events" on public.qalbu_events for all using (true) with check (true);

drop policy if exists "Public habits" on public.qalbu_habits;
create policy "Public habits" on public.qalbu_habits for all using (true) with check (true);

drop policy if exists "Public donations" on public.qalbu_donations;
create policy "Public donations" on public.qalbu_donations for all using (true) with check (true);

drop policy if exists "Public messages" on public.qalbu_messages;
create policy "Public messages" on public.qalbu_messages for all using (true) with check (true);
