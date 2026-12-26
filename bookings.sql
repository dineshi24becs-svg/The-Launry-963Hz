-- bookings.sql
-- Run this SQL in your Supabase Dashboard -> SQL Editor -> New Query
-- Connects to the server sync using table name: public.bookings (SUPABASE_BOOKINGS_TABLE=bookings)

create table if not exists public.bookings (
  id text primary key,
  customer_id text,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  service_id text not null,
  service_name text not null,
  service_duration_minutes integer not null,
  price numeric(10, 2) not null default 0,
  currency_symbol text not null default '₹',
  appointment_date date not null,
  appointment_time text not null,
  notes text default '',
  status text not null default 'pending',
  cancellation_reason text,
  reschedule_request jsonb,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_date_time_idx
  on public.bookings (appointment_date, appointment_time);

create index if not exists bookings_status_idx
  on public.bookings (status);

-- Keep customer names, emails, and phone numbers private while allowing new bookings to be inserted.
alter table public.bookings enable row level security;

drop policy if exists "Allow booking submissions" on public.bookings;
create policy "Allow booking submissions"
  on public.bookings
  for insert
  to anon, authenticated
  with check (true);
