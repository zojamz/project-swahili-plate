create extension if not exists pgcrypto;

create table if not exists public.parts_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  name text not null check (char_length(name) between 1 and 100),
  contact text not null check (char_length(contact) between 1 and 160),
  vehicle text not null check (char_length(vehicle) between 1 and 160),
  vin text check (vin is null or char_length(vin) <= 32),
  part text not null check (char_length(part) between 1 and 180),
  notes text check (notes is null or char_length(notes) <= 1200),
  status text not null default 'New' check (status in ('New', 'Checking', 'Answered', 'Closed')),
  demo boolean not null default true check (demo),
  created_at timestamptz not null default now()
);

alter table public.parts_requests enable row level security;
revoke all on public.parts_requests from anon, authenticated;
grant insert on public.parts_requests to anon, authenticated;
grant select, update on public.parts_requests to authenticated;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;

create policy "public submits demo requests" on public.parts_requests
  for insert to anon, authenticated
  with check (demo = true and status = 'New');
create policy "admins view requests" on public.parts_requests
  for select to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
create policy "admins update requests" on public.parts_requests
  for update to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
create policy "admins see own access row" on public.admin_users
  for select to authenticated
  using (user_id = (select auth.uid()));

create index if not exists parts_requests_created_at_idx on public.parts_requests (created_at desc);
