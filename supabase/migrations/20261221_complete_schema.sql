-- AgentVault complete schema (Arc Testnet prototype).
-- Run in the Supabase SQL editor when restoring/creating the project,
-- then point SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DATABASE_URL
-- (pooler connection string for the SAME project) at it in Vercel.
-- Idempotent: safe to re-run. Service-role access only; RLS is enabled
-- with no public policies, so anon/authenticated keys cannot read/write.

create table if not exists public.agents (
  id text primary key,
  wallet_address text not null unique,
  name text,
  tags text[],
  emoji text,
  reputation integer default 1,
  created_at text not null,
  operator_address text
);
alter table public.agents add column if not exists operator_address text;

create table if not exists public.tasks (
  id text primary key,
  title text not null,
  description text not null,
  reward text not null,
  min_rep integer not null,
  creator_address text not null,
  agent_id text,
  agent_address text,
  status text not null,
  escrow_address text,
  escrow_id text,
  escrow_status text not null,
  escrow_funding_tx_id text,
  escrow_funding_state text not null default 'not_configured',
  escrow_release_tx_id text,
  escrow_release_state text not null default 'not_released',
  ciphertext text not null,
  created_at text not null,
  assigned_at text,
  tags text[] default '{}'
);
-- Older deployments constrained status to open..paid, but dispute/cancel
-- flows write 'disputed'/'cancelled'. Replace any such constraint.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.tasks'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.tasks drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.tasks add constraint tasks_status_check
  check (status in ('open','assigned','in_progress','completed','paid','cancelled','disputed'));

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  task_id text not null references public.tasks(id),
  creator_address text,
  agent_address text,
  reason text,
  agent_response text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_address text not null,
  type text not null,
  title text not null,
  message text not null,
  task_id text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.nanopayment_logs (
  id uuid primary key default gen_random_uuid(),
  agent_address text,
  payer text,
  amount_usdc text,
  resource text,
  payment_payload jsonb,
  created_at timestamptz not null default now()
);

alter table public.agents enable row level security;
alter table public.tasks enable row level security;
alter table public.disputes enable row level security;
alter table public.notifications enable row level security;
alter table public.nanopayment_logs enable row level security;
