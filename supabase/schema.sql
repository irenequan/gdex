-- GDEx database schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again: it only creates what is missing.
--
-- How access works: the GDEx server talks to these tables with the secret key, which
-- bypasses Row Level Security. RLS is switched on with no policies, so the publishable key
-- used by the web and mobile apps cannot read or change any table directly; the apps go
-- through the GDEx server, which applies the rules (who can review, accept, verify, etc.).
--
-- Each table stores one record per row: an id, a few columns used for lookups, and the full
-- record as JSON (doc). The server keeps a copy in memory and writes changed rows back.

create table if not exists public.profiles (
  id text primary key,                 -- Supabase Auth user id (uuid), or a system id such as 'gdex-team'
  doc jsonb not null,                  -- name, roles, institution, region, email, createdAt
  updated_at timestamptz not null default now()
);

create table if not exists public.cases (
  id text primary key,
  submitter_id text generated always as (doc->>'submitterId') stored,
  status text generated always as (doc->>'status') stored,
  doc jsonb not null,                  -- the case, including its reviews
  updated_at timestamptz not null default now()
);

create table if not exists public.ledger (
  id text primary key,
  user_id text generated always as (doc->>'userId') stored,
  doc jsonb not null,                  -- token awards: amount, reason, caseId, at
  updated_at timestamptz not null default now()
);

create table if not exists public.redemptions (
  id text primary key,
  user_id text generated always as (doc->>'userId') stored,
  doc jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.reveals (
  id text primary key,                 -- "<userId>:<caseId>"
  doc jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.dailies (
  id text primary key,                 -- "<userId>:<date>:<caseId>"
  user_id text generated always as (doc->>'userId') stored,
  day text generated always as (doc->>'date') stored,
  doc jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_pins (
  id text primary key,                 -- the UTC date, e.g. 2026-12-03
  doc jsonb not null,                  -- { "caseId": "g3" }
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id text primary key,
  author_id text generated always as (doc->>'authorId') stored,
  doc jsonb not null,                  -- the forum post, including its comments
  updated_at timestamptz not null default now()
);

create index if not exists cases_submitter_idx on public.cases (submitter_id);
create index if not exists ledger_user_idx on public.ledger (user_id);
create index if not exists dailies_user_idx on public.dailies (user_id);
create index if not exists posts_author_idx on public.posts (author_id);

-- Lock every table to the server only.
alter table public.profiles enable row level security;
alter table public.cases enable row level security;
alter table public.ledger enable row level security;
alter table public.redemptions enable row level security;
alter table public.reveals enable row level security;
alter table public.dailies enable row level security;
alter table public.daily_pins enable row level security;
alter table public.posts enable row level security;

-- Newer Supabase projects don't grant table access automatically. Give it to the server's role
-- (service_role, used by the secret key) only; the publishable key (anon/authenticated) gets none.
grant usage on schema public to service_role;
grant select, insert, update, delete on
  public.profiles, public.cases, public.ledger, public.redemptions,
  public.reveals, public.dailies, public.daily_pins, public.posts
to service_role;
revoke all on
  public.profiles, public.cases, public.ledger, public.redemptions,
  public.reveals, public.dailies, public.daily_pins, public.posts
from anon, authenticated;

-- Image uploads. The bucket is public-read so images load in <img> tags; file names are
-- random. Only the server (secret key) can upload. Uploaded images must be de-identified.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', true, 15728640, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
