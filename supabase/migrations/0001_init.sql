-- Rhevix Talent — production schema for Supabase (PostgreSQL).
-- The demo app runs on a local file store with the same shape. Apply this
-- migration, then point the data layer at the Supabase client.

create extension if not exists "pgcrypto";

create type staff_role as enum ('hr', 'interviewer');
create type job_status as enum ('draft', 'published', 'closed');
create type application_status as enum ('active', 'hold', 'rejected', 'selected');
create type interview_status as enum ('awaiting_slots', 'awaiting_candidate', 'scheduled', 'completed', 'skipped', 'cancelled');
create type feedback_decision as enum ('pass', 'fail', 'hold');
create type event_kind as enum ('apply', 'stage', 'status', 'interview', 'feedback', 'email', 'note', 'job');

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role staff_role not null default 'interviewer',
  title text,
  created_at timestamptz not null default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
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
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs (id) on delete cascade,
  candidate_id uuid references auth.users (id) on delete set null,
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index applications_job_idx on applications (job_id, stage);
create index applications_email_idx on applications (lower(email));

create table interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications (id) on delete cascade,
  stage smallint not null check (stage between 1 and 4),
  interviewer_id uuid not null references profiles (id),
  status interview_status not null default 'awaiting_slots',
  slots timestamptz[] not null default '{}',
  scheduled_for timestamptz,
  calendar_event_id text,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index interviews_interviewer_idx on interviews (interviewer_id, status);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null unique references interviews (id) on delete cascade,
  interviewer_id uuid not null references profiles (id),
  decision feedback_decision not null,
  rating smallint not null check (rating between 1 and 5),
  strengths text,
  concerns text,
  notes text,
  created_at timestamptz not null default now()
);

create table timeline_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications (id) on delete cascade,
  actor text not null,
  kind event_kind not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index timeline_application_idx on timeline_events (application_id, created_at desc);

create table workflow_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications (id) on delete cascade,
  name text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index workflow_events_app_idx on workflow_events (application_id, created_at desc);

alter table workflow_events enable row level security;
create policy "workflow events hr read" on workflow_events for select using (is_hr());
create policy "workflow events hr write" on workflow_events for insert with check (is_hr());

create table email_outbox (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references applications (id) on delete set null,
  to_email text not null,
  subject text not null,
  body text not null,
  kind text not null,
  sent boolean not null default false,
  provider_id text,
  created_at timestamptz not null default now()
);

-- Keep updated_at honest.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger jobs_touch before update on jobs for each row execute function touch_updated_at();
create trigger applications_touch before update on applications for each row execute function touch_updated_at();
create trigger interviews_touch before update on interviews for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- RLS ----
alter table profiles enable row level security;
alter table jobs enable row level security;
alter table applications enable row level security;
alter table interviews enable row level security;
alter table feedback enable row level security;
alter table timeline_events enable row level security;
alter table email_outbox enable row level security;

create or replace function is_hr() returns boolean language sql stable security definer as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'hr');
$$;

create or replace function is_assigned(target_application uuid) returns boolean language sql stable security definer as $$
  select exists (
    select 1 from interviews i
    where i.application_id = target_application and i.interviewer_id = auth.uid()
  );
$$;

create policy "profiles read own" on profiles for select using (id = auth.uid() or is_hr());
create policy "profiles hr manage" on profiles for all using (is_hr()) with check (is_hr());

create policy "jobs public read published" on jobs for select using (status = 'published' or is_hr());
create policy "jobs hr write" on jobs for all using (is_hr()) with check (is_hr());

create policy "applications candidate read own" on applications for select
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) or is_hr() or is_assigned(id));
create policy "applications public insert" on applications for insert with check (true);
create policy "applications hr update" on applications for update using (is_hr()) with check (is_hr());

create policy "interviews hr read" on interviews for select using (is_hr() or interviewer_id = auth.uid() or is_assigned(application_id));
create policy "interviews interviewer update" on interviews for update
  using (interviewer_id = auth.uid() or is_hr()) with check (interviewer_id = auth.uid() or is_hr());
create policy "interviews hr insert" on interviews for insert with check (is_hr());

create policy "feedback read" on feedback for select using (is_hr() or interviewer_id = auth.uid());
create policy "feedback interviewer insert" on feedback for insert with check (interviewer_id = auth.uid() or is_hr());

create policy "timeline read" on timeline_events for select using (is_hr() or is_assigned(application_id) or exists (
  select 1 from applications a where a.id = application_id and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
));
create policy "timeline hr insert" on timeline_events for insert with check (is_hr());

create policy "outbox hr read" on email_outbox for select using (is_hr());

-- Private resume bucket. Files are named <application_id>/<filename>.
insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false)
on conflict (id) do nothing;

create policy "resume upload on apply" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'resumes');

create policy "resume read by owners" on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and (is_hr() or is_assigned((split_part(name, '/', 1))::uuid))
  );

create policy "resume candidate read" on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and exists (
      select 1 from applications a
      where a.id::text = split_part(name, '/', 1)
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );
