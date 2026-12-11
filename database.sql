-- =========================================================
-- SKEMA DATABASE SUPABASE — QALBU APP v1.4
-- Jalankan di Supabase: SQL Editor -> New Query -> tempel semua -> Run
-- Aman dijalankan berulang kali (tidak menghapus data yang sudah ada).
-- =========================================================

-- 1. Pengguna (login WA + PIN, atau otomatis dari akun Nawa)
create table if not exists public.qalbu_users (
  id uuid default gen_random_uuid() primary key,
  wa text unique not null,
  full_name text not null,
  pin text not null default '-',
  avatar_url text default '',
  created_at timestamptz default now()
);
alter table public.qalbu_users add column if not exists avatar_url text default '';
alter table public.qalbu_users alter column pin set default '-';

-- 2. Agenda komunitas
create table if not exists public.qalbu_events (
  id uuid default gen_random_uuid() primary key,
  day_label text not null,
  title text not null,
  event_time text not null,
  location text not null default 'Komunitas',
  is_done boolean default false,
  created_at timestamptz default now()
);

-- 3. Ceklis amalan harian (mutaba'ah)
create table if not exists public.qalbu_habits (
  id uuid default gen_random_uuid() primary key,
  user_wa text not null,
  habit_date date default current_date,
  title text not null,
  icon text default '🕌',
  is_completed boolean default false,
  created_at timestamptz default now()
);
create index if not exists qalbu_habits_user_date on public.qalbu_habits (user_wa, habit_date);

-- 4. Infaq komunitas
create table if not exists public.qalbu_donations (
  id uuid default gen_random_uuid() primary key,
  donor_name text not null,
  amount numeric not null,
  note text,
  created_at timestamptz default now()
);

-- 5. Chat komunitas (realtime)
create table if not exists public.qalbu_messages (
  id uuid default gen_random_uuid() primary key,
  sender_wa text not null,
  sender_name text not null,
  sender_avatar text default '',
  room text default 'komunitas',
  message_text text not null,
  created_at timestamptz default now()
);
create index if not exists qalbu_messages_room_time on public.qalbu_messages (room, created_at desc);

-- Aktifkan chat realtime
do $$ begin
  alter publication supabase_realtime add table public.qalbu_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- RLS (akses publik dengan anon key, sama seperti versi sebelumnya)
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
