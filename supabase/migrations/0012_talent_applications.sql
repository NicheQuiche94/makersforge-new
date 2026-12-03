-- Talent Directory applications (Andre 2026-12-03). Server-only (service role): RLS on, no policies.
create table if not exists public.talent_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  name text not null,
  discipline text,
  queue int,
  status text not null default 'new',
  data jsonb not null
);
create index if not exists talent_applications_status_idx on public.talent_applications (status, created_at);
alter table public.talent_applications enable row level security;
