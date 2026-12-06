-- MarvicSpringville Newsletter Studio schema
-- Run this in your Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Admin allowlist (insert your admin sign-in email after running this script)
create table if not exists public.newsletter_admins (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.newsletter_admins enable row level security;
revoke all on public.newsletter_admins from anon, authenticated;

create or replace function public.is_newsletter_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.newsletter_admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2. Subscribers
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  status text not null default 'active' check (status in ('active', 'unsubscribed')),
  source text not null default 'waitlist',
  consent_at timestamptz not null default now(),
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newsletter_subscribers_status
  on public.newsletter_subscribers (status, created_at desc);

-- 3. Campaigns (drafts + sent history)
create table if not exists public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  preview_text text not null default '',
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'failed')),
  recipient_count integer not null default 0,
  error_message text,
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newsletter_campaigns_updated
  on public.newsletter_campaigns (updated_at desc);

-- Updated-at trigger
create or replace function public.newsletter_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_newsletter_subscribers_updated_at on public.newsletter_subscribers;
create trigger trg_newsletter_subscribers_updated_at
  before update on public.newsletter_subscribers
  for each row execute function public.newsletter_touch_updated_at();

drop trigger if exists trg_newsletter_campaigns_updated_at on public.newsletter_campaigns;
create trigger trg_newsletter_campaigns_updated_at
  before update on public.newsletter_campaigns
  for each row execute function public.newsletter_touch_updated_at();

-- Row Level Security
alter table public.newsletter_subscribers enable row level security;
alter table public.newsletter_campaigns enable row level security;

drop policy if exists "Admins can manage subscribers" on public.newsletter_subscribers;
create policy "Admins can manage subscribers"
  on public.newsletter_subscribers
  for all
  to authenticated
  using (public.is_newsletter_admin())
  with check (public.is_newsletter_admin());

drop policy if exists "Admins can manage campaigns" on public.newsletter_campaigns;
create policy "Admins can manage campaigns"
  on public.newsletter_campaigns
  for all
  to authenticated
  using (public.is_newsletter_admin())
  with check (public.is_newsletter_admin());

grant select, insert, update, delete on public.newsletter_subscribers to authenticated;
grant select, insert, update, delete on public.newsletter_campaigns to authenticated;
grant all on public.newsletter_subscribers, public.newsletter_campaigns, public.newsletter_admins to service_role;

-- Public RPC for waitlist / newsletter signup (no table read access required)
create or replace function public.subscribe_waitlist(
  p_email text,
  p_source text default 'waitlist'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_source text := left(coalesce(nullif(trim(p_source), ''), 'waitlist'), 64);
begin
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Please enter a valid email address.';
  end if;

  insert into public.newsletter_subscribers (email, status, source, consent_at, unsubscribed_at)
  values (v_email, 'active', v_source, now(), null)
  on conflict (email) do update
    set status = 'active',
        source = excluded.source,
        consent_at = now(),
        unsubscribed_at = null,
        updated_at = now();

  return jsonb_build_object('subscribed', true);
end;
$$;

revoke all on function public.subscribe_waitlist(text, text) from public;
grant execute on function public.subscribe_waitlist(text, text) to anon, authenticated;

-- Public RPC for 1-click unsubscribe via token
create or replace function public.unsubscribe_by_token(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.newsletter_subscribers
     set status = 'unsubscribed',
         unsubscribed_at = now(),
         updated_at = now()
   where unsubscribe_token = p_token
  returning email into v_email;

  if v_email is null then
    return jsonb_build_object('unsubscribed', false);
  end if;

  return jsonb_build_object('unsubscribed', true);
end;
$$;

revoke all on function public.unsubscribe_by_token(uuid) from public;
grant execute on function public.unsubscribe_by_token(uuid) to anon, authenticated;
