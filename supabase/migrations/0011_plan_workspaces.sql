-- Hiring planner: each person's studio profile and roles, saved under the email
-- that unlocked the planner, so they can open their plans on any device.
-- Server-only (service role): RLS on, no policies. Applied 2026-12-03.
create table if not exists public.plan_workspaces (
  email text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.plan_workspaces enable row level security;
