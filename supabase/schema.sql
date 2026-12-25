-- Rankup v1 database schema with strict per-user Row Level Security
-- Applied to Supabase project via migration: init_rankup_v1_schema

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Targets (job pipeline items)
create table public.targets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company text not null,
  role text not null,
  location text not null default '',
  source text not null default '',
  job_url text,
  match_rating smallint not null default 0 check (match_rating between 0 and 100),
  status text not null default 'target_spotted' check (
    status in (
      'target_spotted',
      'locked_in',
      'dodged',
      'match_played',
      'ping_sent',
      'gone_dark',
      'clutch_round',
      'round_lost',
      'match_won'
    )
  ),
  sentinel_summary text not null default '',
  anchor_hold boolean not null default false,
  pings_sent integer not null default 0 check (pings_sent >= 0),
  spotted_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index targets_user_status_updated_idx
  on public.targets (user_id, status, updated_at desc);

create trigger targets_set_updated_at
  before update on public.targets
  for each row execute function public.set_updated_at();

-- 2. Agent requests (written by web HUD buttons, polled by local n8n every 2 minutes)
create table public.agent_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  request_type text not null check (
    request_type in (
      'scout_now',
      'lock_in',
      'dodge',
      'release_anchor_halt',
      'score_target'
    )
  ),
  target_id bigint references public.targets(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'done', 'failed')
  ),
  error_message text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index agent_requests_user_status_created_idx
  on public.agent_requests (user_id, status, created_at desc);

create index agent_requests_target_id_idx
  on public.agent_requests (target_id)
  where target_id is not null;

-- 3. Match log (every agent action: time, agent, model, cost, result, reason)
create table public.match_log (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_id bigint references public.targets(id) on delete set null,
  agent_id text not null check (
    agent_id in (
      'scout',
      'sentinel',
      'support',
      'checker',
      'anchor',
      'entry',
      'intel',
      'squad_leader'
    )
  ),
  model text not null,
  cost_usd numeric(10, 6) not null default 0 check (cost_usd >= 0),
  result text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index match_log_user_created_idx
  on public.match_log (user_id, created_at desc);

create index match_log_target_id_idx
  on public.match_log (target_id)
  where target_id is not null;

-- 4. Player progress (XP, rank, weekly quest, streak, armor shards, Season 0 one-time flag)
create table public.player_progress (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  season smallint not null default 1 check (season >= 1),
  xp integer not null default 0 check (xp >= 0),
  weekly_matches_played integer not null default 0 check (weekly_matches_played >= 0),
  weekly_quest_target smallint not null default 7 check (weekly_quest_target between 5 and 10),
  week_start_date date not null default date_trunc('week', current_date)::date,
  streak_weeks integer not null default 0 check (streak_weeks >= 0),
  armor_shards integer not null default 0 check (armor_shards >= 0),
  rejection_armor_badges integer not null default 0 check (rejection_armor_badges >= 0),
  season_zero_imported boolean not null default false,
  season_zero_records integer not null default 0 check (season_zero_records >= 0),
  season_zero_xp integer not null default 0 check (season_zero_xp >= 0),
  clutch_rounds_logged integer not null default 0 check (clutch_rounds_logged >= 0),
  pings_logged integer not null default 0 check (pings_logged >= 0),
  season_complete boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger player_progress_set_updated_at
  before update on public.player_progress
  for each row execute function public.set_updated_at();

-- Explicit privileges: authenticated only, no anon access
revoke all on public.targets, public.agent_requests, public.match_log, public.player_progress from anon;
grant select, insert, update, delete on public.targets, public.agent_requests, public.match_log, public.player_progress to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Enable Row Level Security on every table
alter table public.targets enable row level security;
alter table public.agent_requests enable row level security;
alter table public.match_log enable row level security;
alter table public.player_progress enable row level security;

-- RLS policies: targets
create policy "targets_select_own"
  on public.targets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "targets_insert_own"
  on public.targets for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "targets_update_own"
  on public.targets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "targets_delete_own"
  on public.targets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: agent_requests
create policy "agent_requests_select_own"
  on public.agent_requests for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "agent_requests_insert_own"
  on public.agent_requests for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "agent_requests_update_own"
  on public.agent_requests for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "agent_requests_delete_own"
  on public.agent_requests for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: match_log
create policy "match_log_select_own"
  on public.match_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "match_log_insert_own"
  on public.match_log for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "match_log_update_own"
  on public.match_log for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "match_log_delete_own"
  on public.match_log for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: player_progress
create policy "player_progress_select_own"
  on public.player_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "player_progress_insert_own"
  on public.player_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "player_progress_update_own"
  on public.player_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "player_progress_delete_own"
  on public.player_progress for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Columns added to the live database during v1, recorded here so a new setup matches it
alter table public.targets add column if not exists job_description text;
alter table public.targets add column if not exists posted_at timestamptz;
alter table public.targets add column if not exists dedupe_key text;
alter table public.targets add column if not exists sentinel_detail jsonb;
alter table public.targets alter column match_rating drop not null;
alter table public.targets alter column match_rating drop default;
create unique index if not exists targets_user_dedupe_key_idx on public.targets (user_id, dedupe_key);

-- Application page (v2): the tailored resume and message for a job, plus your contact line
alter table public.targets add column posted_confirmed boolean not null default false;

alter table public.agent_requests drop constraint agent_requests_request_type_check;
alter table public.agent_requests add constraint agent_requests_request_type_check check (
  request_type in ('scout_now', 'lock_in', 'dodge', 'release_anchor_halt', 'score_target', 'make_pack')
);

create table public.application_packs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_id bigint not null references public.targets(id) on delete cascade,
  resume jsonb not null,
  file_name text not null,
  subject text not null default '',
  message text not null default '',
  answers jsonb not null default '[]'::jsonb,
  missing jsonb not null default '[]'::jsonb,
  model text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, target_id)
);
create index application_packs_target_id_idx on public.application_packs (target_id);
create trigger application_packs_set_updated_at
  before update on public.application_packs
  for each row execute function public.set_updated_at();

-- Only the app reads this. n8n and the AI never need it.
create table public.resume_contact (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  contact_line text not null check (char_length(contact_line) between 5 and 200)
);

revoke all on public.application_packs, public.resume_contact from anon;
grant select, insert, update, delete on public.application_packs, public.resume_contact to authenticated;
alter table public.application_packs enable row level security;
alter table public.resume_contact enable row level security;
create policy "application_packs_own" on public.application_packs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "resume_contact_own" on public.resume_contact for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
