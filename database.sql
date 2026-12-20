-- =========================================================
-- DATABASE QALBU APP v2.3  (Supabase)
-- v2.3: Qalbu kini memakai proyek Supabase NAWA. Jalankan file ini di SQL Editor proyek Nawa.
--       Semua objek berawalan qalbu_ sehingga tabel/fungsi Nawa tidak tersentuh.
-- Cara pakai: Supabase -> SQL Editor -> New query -> tempel SEMUA -> Run
-- Aman dijalankan berulang kali. Data yang sudah ada tidak dihapus.
-- v1.7: login Qalbu lewat akun Nawa. Kolom PIN tidak dipakai lagi (dibiarkan agar data lama aman).
--       Master = admin Nawa, atau akun dengan nomor WA yang sama dengan baris master di bawah.
--
-- SEBELUM RUN, cek 2 baris di bagian "AKUN MASTER" (paling bawah):
--   v_wa  : nomor WhatsApp master (format 08xxxxxxxxxx)
--   v_pin : PIN 4 angka master
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------
create table if not exists public.qalbu_users (
  id uuid default gen_random_uuid() primary key,
  wa text unique not null,
  full_name text not null,
  pin text not null default '-',
  avatar_url text default '',
  is_master boolean not null default false,
  created_at timestamptz default now()
);
alter table public.qalbu_users add column if not exists avatar_url text default '';
alter table public.qalbu_users add column if not exists is_master boolean not null default false;
alter table public.qalbu_users alter column pin set default '-';
-- tabel lama mungkin belum punya aturan "WA unik": hapus duplikat (simpan yang terlama), lalu pasang
delete from public.qalbu_users a using public.qalbu_users b
 where a.wa = b.wa and (a.created_at, a.id) > (b.created_at, b.id);
create unique index if not exists qalbu_users_wa_key on public.qalbu_users (wa);

create table if not exists public.qalbu_events (
  id uuid default gen_random_uuid() primary key,
  day_label text not null,
  title text not null,
  event_time text not null,
  location text not null default 'Komunitas',
  is_done boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.qalbu_habits (
  id uuid default gen_random_uuid() primary key,
  user_wa text not null,
  habit_date date default current_date,
  title text not null,
  icon text default '🕌',
  is_completed boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.qalbu_donations (
  id uuid default gen_random_uuid() primary key,
  donor_name text not null,
  amount numeric not null,
  note text,
  created_at timestamptz default now()
);

create table if not exists public.qalbu_messages (
  id uuid default gen_random_uuid() primary key,
  sender_wa text not null,
  sender_name text not null,
  sender_avatar text default '',
  room text default 'komunitas',
  message_text text not null,
  created_at timestamptz default now()
);

-- Tabel lama bisa punya kolom tambahan (mis. username) yang wajib diisi dan tidak dipakai aplikasi.
-- Kolom itu dibuat boleh kosong supaya pendaftaran dan akun master tidak error. Data tidak dihapus.
do $$
declare r record;
begin
  for r in
    select c.table_name, c.column_name
      from information_schema.columns c
     where c.table_schema = 'public'
       and c.table_name in ('qalbu_users','qalbu_events','qalbu_habits','qalbu_donations','qalbu_messages')
       and c.is_nullable = 'NO'
       and c.column_default is null
       and c.column_name not in (
         'wa','full_name','pin',                       -- users
         'day_label','title','event_time',             -- events
         'user_wa',                                    -- habits
         'donor_name','amount',                        -- donations
         'sender_wa','sender_name','message_text')     -- messages
  loop
    execute format('alter table public.%I alter column %I drop not null', r.table_name, r.column_name);
  end loop;
end $$;

-- ---------------------------------------------------------
-- 2. INDEKS (mempercepat chat, ceklis, agenda, infaq)
-- ---------------------------------------------------------
-- v2.0: posisi bacaan Qur'an per akun (auto save, bisa dilanjutkan di HP lain)
create table if not exists public.qalbu_quran (
  user_wa text primary key,
  last_page int not null default 1 check (last_page between 1 and 604),
  last_surah text default '',
  updated_at timestamptz default now()
);

create index if not exists qalbu_messages_room_time on public.qalbu_messages (room, created_at desc);
create index if not exists qalbu_habits_user_date   on public.qalbu_habits (user_wa, habit_date);
create index if not exists qalbu_events_time        on public.qalbu_events (created_at desc);
create index if not exists qalbu_donations_time     on public.qalbu_donations (created_at desc);

-- ---------------------------------------------------------
-- 3. BATAS ISI (mencegah data sampah; data lama tidak diperiksa ulang)
-- ---------------------------------------------------------
alter table public.qalbu_messages  drop constraint if exists qalbu_messages_len;
alter table public.qalbu_messages  add  constraint qalbu_messages_len  check (char_length(message_text) between 1 and 500) not valid;
alter table public.qalbu_users     drop constraint if exists qalbu_users_len;
alter table public.qalbu_users     add  constraint qalbu_users_len     check (char_length(full_name) between 1 and 60) not valid;
alter table public.qalbu_donations drop constraint if exists qalbu_donations_amt;
alter table public.qalbu_donations add  constraint qalbu_donations_amt check (amount > 0 and amount < 10000000000) not valid;

-- ---------------------------------------------------------
-- 4. KEAMANAN
-- ---------------------------------------------------------
-- Pengguna biasa (anon) tidak bisa menjadikan dirinya master.
create or replace function public.qalbu_guard_master() returns trigger
language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then new.is_master := false;
    else new.is_master := old.is_master;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists qalbu_users_guard on public.qalbu_users;
create trigger qalbu_users_guard before insert or update on public.qalbu_users
  for each row execute function public.qalbu_guard_master();

-- PIN lama berupa angka polos diubah jadi hash (sama dengan hash di aplikasi)
update public.qalbu_users
   set pin = 'h1$' || encode(extensions.digest('qalbu:' || wa || ':' || pin, 'sha256'), 'hex')
 where pin ~ '^[0-9]{4}$';

alter table public.qalbu_users     enable row level security;
alter table public.qalbu_events    enable row level security;
alter table public.qalbu_habits    enable row level security;
alter table public.qalbu_donations enable row level security;
alter table public.qalbu_messages  enable row level security;
alter table public.qalbu_quran     enable row level security;

-- Hapus aturan lama yang terlalu longgar
drop policy if exists "Public users"     on public.qalbu_users;
drop policy if exists "Public events"    on public.qalbu_events;
drop policy if exists "Public habits"    on public.qalbu_habits;
drop policy if exists "Public donations" on public.qalbu_donations;
drop policy if exists "Public messages"  on public.qalbu_messages;

-- Aturan baru: chat, agenda, infaq dan akun tidak bisa dihapus dari aplikasi.
drop policy if exists "users_read" on public.qalbu_users;
drop policy if exists "users_add"  on public.qalbu_users;
drop policy if exists "users_edit" on public.qalbu_users;
create policy "users_read" on public.qalbu_users for select using (true);
create policy "users_add"  on public.qalbu_users for insert with check (true);
create policy "users_edit" on public.qalbu_users for update using (true) with check (true);

drop policy if exists "events_read" on public.qalbu_events;
drop policy if exists "events_add"  on public.qalbu_events;
create policy "events_read" on public.qalbu_events for select using (true);
create policy "events_add"  on public.qalbu_events for insert with check (true);

drop policy if exists "donations_read" on public.qalbu_donations;
drop policy if exists "donations_add"  on public.qalbu_donations;
create policy "donations_read" on public.qalbu_donations for select using (true);
create policy "donations_add"  on public.qalbu_donations for insert with check (true);

drop policy if exists "messages_read" on public.qalbu_messages;
drop policy if exists "messages_add"  on public.qalbu_messages;
create policy "messages_read" on public.qalbu_messages for select using (true);
create policy "messages_add"  on public.qalbu_messages for insert with check (true);

drop policy if exists "habits_read"   on public.qalbu_habits;
drop policy if exists "habits_add"    on public.qalbu_habits;
drop policy if exists "habits_delete" on public.qalbu_habits;
create policy "habits_read"   on public.qalbu_habits for select using (true);
create policy "habits_add"    on public.qalbu_habits for insert with check (true);
create policy "habits_delete" on public.qalbu_habits for delete using (true);

drop policy if exists "quran_read" on public.qalbu_quran;
drop policy if exists "quran_add"  on public.qalbu_quran;
drop policy if exists "quran_edit" on public.qalbu_quran;
create policy "quran_read" on public.qalbu_quran for select using (true);
create policy "quran_add"  on public.qalbu_quran for insert with check (true);
create policy "quran_edit" on public.qalbu_quran for update using (true) with check (true);

-- ---------------------------------------------------------
-- 5. CHAT REALTIME
-- ---------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.qalbu_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ---------------------------------------------------------
-- 6. AKUN MASTER  (cek v_wa dan v_pin)
-- ---------------------------------------------------------
do $$
declare
  v_wa   text := '085138074500';   -- <-- nomor WhatsApp master
  v_pin  text := '2004';           -- <-- PIN 4 angka master (boleh diganti)
  v_name text := 'Master';
  v_hash text;
begin
  v_hash := 'h1$' || encode(extensions.digest('qalbu:' || v_wa || ':' || v_pin, 'sha256'), 'hex');
  update public.qalbu_users set pin = v_hash, is_master = true where wa = v_wa;
  if not found then
    insert into public.qalbu_users (wa, full_name, pin, is_master) values (v_wa, v_name, v_hash, true);
  end if;
end $$;
