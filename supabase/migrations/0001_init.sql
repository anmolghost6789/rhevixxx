-- Rhevix Talent — production schema for Supabase (PostgreSQL).
-- Matches lib/talent/types.ts and lib/talent/store.ts one-to-one using text IDs
-- so both local demo records and server-generated IDs work without translation.
-- All reads/writes go through the server using SUPABASE_SERVICE_ROLE_KEY.
-- RLS is enabled with deny-by-default for anon/authenticated clients.

create type staff_role as enum ('hr', 'interviewer');
create type job_status as enum ('draft', 'published', 'closed');
create type application_status as enum ('active', 'hold', 'rejected', 'selected');
create type interview_status as enum ('awaiting_slots', 'awaiting_candidate', 'scheduled', 'completed', 'skipped', 'cancelled');
create type feedback_decision as enum ('pass', 'fail', 'hold');
create type event_kind as enum ('apply', 'stage', 'status', 'interview', 'feedback', 'email', 'note', 'job', 'screening');

create table profiles (
  id text primary key,
  full_name text not null,
  email text not null unique,
  role staff_role not null default 'interviewer',
  title text,
  password_hash text,
  session_version integer not null default 0,
  created_at timestamptz not null default now()
);

create table jobs (
  id text primary key,
  title text not null,
  team text not null default 'General',
  location text not null,
  mode text not null check (mode in ('Remote', 'Hybrid', 'On-site')),
  employment text not null check (employment in ('Full-time', 'Contract')),
  experience text not null,
  summary text not null default '',
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  status job_status not null default 'draft',
  stage_interviewers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table applications (
  id text primary key,
  job_id text not null references jobs (id) on delete cascade,
  name text not null,
  email text not null,
  phone text not null,
  location text,
  linkedin text,
  notice text,
  note text,
  resume_path text,
  resume_name text,
  stage smallint not null default 1 check (stage between 1 and 4),
  status application_status not null default 'active',
  screening jsonb,
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index applications_job_idx on applications (job_id, stage);
create index applications_email_idx on applications (lower(email));

create table interviews (
  id text primary key,
  application_id text not null references applications (id) on delete cascade,
  stage smallint not null check (stage between 1 and 4),
  interviewer_id text not null references profiles (id),
  status interview_status not null default 'awaiting_slots',
  slots timestamptz[] not null default '{}',
  scheduled_for timestamptz,
  duration_minutes smallint not null default 45,
  calendar_event_id text,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index interviews_interviewer_idx on interviews (interviewer_id, status);
create index interviews_application_idx on interviews (application_id, stage);

create table feedback (
  interview_id text primary key references interviews (id) on delete cascade,
  interviewer_id text not null references profiles (id),
  decision feedback_decision not null,
  rating smallint not null check (rating between 1 and 5),
  strengths text,
  concerns text,
  notes text,
  created_at timestamptz not null default now()
);

-- Audit log: application_id holds an application ID, "job:<id>", or "settings",
-- so intentionally no foreign key constraint.
create table timeline_events (
  id text primary key,
  application_id text not null,
  actor text not null,
  kind event_kind not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index timeline_application_idx on timeline_events (application_id, created_at desc);

create table workflow_events (
  id text primary key,
  application_id text not null,
  name text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index workflow_events_app_idx on workflow_events (application_id, created_at desc);

create table email_outbox (
  id text primary key,
  application_id text references applications (id) on delete set null,
  to_email text not null,
  subject text not null,
  body text not null,
  kind text not null,
  sent boolean not null default false,
  provider_id text,
  created_at timestamptz not null default now()
);

create table password_reset_tokens (
  token text primary key,
  user_id text not null references profiles (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index password_reset_user_idx on password_reset_tokens (user_id);

create table candidate_access_tokens (
  token text primary key,
  email text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index candidate_access_email_idx on candidate_access_tokens (lower(email));

-- Keep updated_at current.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger jobs_touch before update on jobs for each row execute function touch_updated_at();
create trigger applications_touch before update on applications for each row execute function touch_updated_at();
create trigger interviews_touch before update on interviews for each row execute function touch_updated_at();

-- Enable RLS everywhere (deny-by-default for anon/authenticated).
-- Server routes use SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
alter table profiles enable row level security;
alter table jobs enable row level security;
alter table applications enable row level security;
alter table interviews enable row level security;
alter table feedback enable row level security;
alter table timeline_events enable row level security;
alter table workflow_events enable row level security;
alter table email_outbox enable row level security;
alter table password_reset_tokens enable row level security;
alter table candidate_access_tokens enable row level security;

-- Optional read-only policy for published jobs if ever queried client-side.
create policy "jobs public read published" on jobs for select using (status = 'published');

-- Private resume storage bucket (server uploads and downloads via service role).
insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false)
on conflict (id) do nothing;
