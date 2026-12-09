-- =====================================================================
-- WEST MUN 2027 — Centralized Email Management & Team Member Registration
--
-- Supports ONLY the three operational teams:
--   1. security
--   2. volunteers
--   3. media (Media & Press)
--
-- Safe & idempotent: preserves all existing records, invites, and emails.
-- =====================================================================

-- 1. Single-use team invitation tokens (hashes stored; raw tokens never stored)
create table if not exists public.team_signup_invites (
  id                uuid primary key default gen_random_uuid(),
  registration_id   uuid references public.team_registrations(id) on delete set null,
  email             text not null,
  recipient_name    text not null default '',
  team              text not null,
  section           text,
  token_hash        text not null unique,
  expires_at        timestamptz not null default (now() + interval '30 days'),
  redeemed_at       timestamptz,
  revoked_at        timestamptz,
  claimed_at        timestamptz,
  claim_id          uuid,
  verified_user_id  uuid references auth.users(id) on delete set null,
  last_sent_at      timestamptz,
  created_by        uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now()
);

do $$
begin
  -- Allow admin-added manual team invitations alongside team_registrations links
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'team_signup_invites'
      and column_name = 'registration_id'
      and is_nullable = 'NO'
  ) then
    alter table public.team_signup_invites alter column registration_id drop not null;
  end if;
end $$;

alter table public.team_signup_invites
  add column if not exists recipient_name text not null default '',
  add column if not exists expires_at timestamptz not null default (now() + interval '30 days'),
  add column if not exists redeemed_at timestamptz,
  add column if not exists revoked_at timestamptz,
  add column if not exists claimed_at timestamptz,
  add column if not exists claim_id uuid,
  add column if not exists verified_user_id uuid references auth.users(id) on delete set null,
  add column if not exists last_sent_at timestamptz,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists created_at timestamptz not null default now();

create unique index if not exists team_signup_invites_token_hash_uidx
  on public.team_signup_invites (token_hash);

create index if not exists team_signup_invites_email_team_idx
  on public.team_signup_invites (lower(email), team, created_at desc);

create index if not exists team_signup_invites_registration_idx
  on public.team_signup_invites (registration_id, created_at desc);

-- Strictly restrict raw invitation records (including token_hash) to service_role
alter table public.team_signup_invites enable row level security;
revoke all on table public.team_signup_invites from public, anon, authenticated;
grant all on table public.team_signup_invites to service_role;


-- 2. Centralized email delivery history & audit log (compatible with existing wm_email_messages)
create table if not exists public.wm_email_messages (
  id                   uuid primary key default gen_random_uuid(),
  created_at           timestamptz not null default now(),
  applicant_id         uuid references public.team_registrations(id) on delete set null,
  applicant_type       text not null default 'team',
  source_applicant_id  uuid,
  department           text,
  invite_id            uuid references public.team_signup_invites(id) on delete set null,
  is_resend            boolean not null default false,
  recipient_email      text not null,
  recipient_name       text not null default '',
  subject              text not null,
  body_text            text not null default '',
  body_html            text,
  template_key         text not null default 'team_invite',
  status               text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  provider             text not null default 'gmail',
  provider_message_id  text,
  error_message        text,
  sent_by              uuid references auth.users(id) on delete set null,
  sent_at              timestamptz
);

alter table public.wm_email_messages
  add column if not exists applicant_id uuid references public.team_registrations(id) on delete set null,
  add column if not exists applicant_type text not null default 'team',
  add column if not exists source_applicant_id uuid,
  add column if not exists department text,
  add column if not exists invite_id uuid references public.team_signup_invites(id) on delete set null,
  add column if not exists is_resend boolean not null default false,
  add column if not exists recipient_email text,
  add column if not exists recipient_name text not null default '',
  add column if not exists subject text,
  add column if not exists body_text text not null default '',
  add column if not exists body_html text,
  add column if not exists template_key text not null default 'team_invite',
  add column if not exists status text not null default 'queued',
  add column if not exists provider text not null default 'gmail',
  add column if not exists provider_message_id text,
  add column if not exists error_message text,
  add column if not exists sent_by uuid references auth.users(id) on delete set null,
  add column if not exists sent_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

create index if not exists wm_email_messages_department_idx
  on public.wm_email_messages (department, created_at desc);

create index if not exists wm_email_messages_recipient_dept_idx
  on public.wm_email_messages (lower(recipient_email), department, created_at desc);

alter table public.wm_email_messages enable row level security;

drop policy if exists "Admins read email messages" on public.wm_email_messages;
create policy "Admins read email messages"
  on public.wm_email_messages
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "HR heads read email messages" on public.wm_email_messages;
create policy "HR heads read email messages"
  on public.wm_email_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.department_heads h
      where h.user_id = (select auth.uid())
        and h.department = 'hr'
        and h.active = true
    )
  );

revoke all on table public.wm_email_messages from public, anon;
grant select on table public.wm_email_messages to authenticated;
grant all on table public.wm_email_messages to service_role;
