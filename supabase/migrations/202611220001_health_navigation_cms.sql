create extension if not exists pgcrypto;

create type public.content_kind as enum ('article', 'story', 'action_plan', 'resource', 'book');
create type public.content_status as enum ('draft', 'review', 'approved', 'published', 'archived');
create type public.category_kind as enum ('topic', 'situation');

create or replace function public.current_app_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'user');
$$;

create or replace function public.has_cms_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt() -> 'app_metadata' ->> 'role') = any (allowed_roles);
$$;

create or replace function public.source_urls_are_valid(source_urls text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(url ~ '^https?://[^[:space:]]+$'), true)
  from unnest(source_urls) as item(url);
$$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  kind public.category_kind not null default 'topic',
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.categories (kind, slug, name, description, sort_order)
values
  ('situation', 'new-diagnosis', 'I’ve Just Been Diagnosed', 'Find clear guidance and preparation resources for a new diagnosis.', 1),
  ('situation', 'improve-health', 'I Want To Improve My Health', 'Explore practical resources for everyday wellbeing.', 2),
  ('situation', 'support-someone', 'I’m Supporting Someone', 'Find resources to help you support someone important to you.', 3),
  ('situation', 'specific-health-concern', 'I Have A Specific Health Concern', 'Browse published guidance and resources by topic.', 4)
on conflict (slug) do update set
  kind = excluded.kind,
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = true;

create table public.media (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  alt_text text,
  bucket text not null check (bucket in ('health-media', 'digital-products')),
  object_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  is_private boolean not null default false,
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (bucket, object_path),
  constraint media_privacy_matches_bucket check (
    (bucket = 'digital-products' and is_private and mime_type = 'application/pdf') or
    (bucket = 'health-media' and not is_private and mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif'))
  )
);

create table public.content_entries (
  id uuid primary key default gen_random_uuid(),
  kind public.content_kind not null,
  status public.content_status not null default 'draft',
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text not null default '',
  body jsonb not null default '{"blocks":[]}'::jsonb,
  category_id uuid references public.categories(id) on delete set null,
  cover_media_id uuid references public.media(id) on delete set null,
  author_id uuid references auth.users(id) on delete set null,
  submitted_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  sources text[] not null default '{}',
  medical_review_note text,
  price_minor integer check (price_minor is null or price_minor > 0),
  product_media_id uuid references public.media(id) on delete restrict,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint book_requires_product check (
    kind <> 'book' or (price_minor is not null and product_media_id is not null)
  ),
  constraint published_requires_date check (status <> 'published' or published_at is not null)
);

alter table public.content_entries
  add constraint published_health_content_requires_review
  check (
    status <> 'published' or
    kind not in ('article', 'action_plan', 'resource') or
    (cardinality(sources) > 0 and reviewed_by is not null and reviewed_at is not null)
  );
alter table public.content_entries
  add constraint content_source_urls_valid check (public.source_urls_are_valid(sources));

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique
);

create table public.content_tags (
  content_id uuid not null references public.content_entries(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (content_id, tag_id)
);

create table public.content_audit_log (
  id bigint generated always as identity primary key,
  content_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  old_status public.content_status,
  new_status public.content_status,
  event text not null check (event in ('created', 'transitioned', 'deleted')),
  created_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  consent_at timestamptz not null,
  consent_source text not null,
  brevo_contact_id bigint,
  status text not null default 'pending' check (status in ('pending', 'active', 'unsubscribed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.book_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  content_id uuid not null references public.content_entries(id),
  buyer_email text not null,
  amount_minor integer not null check (amount_minor > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  paystack_reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  paid_at timestamptz,
  delivery_email_sent_at timestamptz,
  delivery_email_claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.edge_rate_limits (
  fingerprint text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

alter table public.edge_rate_limits enable row level security;

create or replace function public.consume_edge_rate_limit(
  p_fingerprint text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
begin
  delete from public.edge_rate_limits where updated_at < now() - interval '2 days';
  insert into public.edge_rate_limits (fingerprint, window_started_at, request_count)
  values (p_fingerprint, now(), 1)
  on conflict (fingerprint) do update set
    window_started_at = case
      when public.edge_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then now() else public.edge_rate_limits.window_started_at end,
    request_count = case
      when public.edge_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then 1 else public.edge_rate_limits.request_count + 1 end,
    updated_at = now()
  returning request_count into current_count;
  return current_count <= p_max_requests;
end;
$$;

create index content_public_listing_idx on public.content_entries(kind, published_at desc)
  where status = 'published';
create index content_category_idx on public.content_entries(category_id, published_at desc);
create index content_tags_tag_idx on public.content_tags(tag_id, content_id);
create index book_orders_user_idx on public.book_orders(user_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger categories_touch_updated_at before update on public.categories
  for each row execute function public.touch_updated_at();
create trigger content_entries_touch_updated_at before update on public.content_entries
  for each row execute function public.touch_updated_at();
create trigger newsletter_subscribers_touch_updated_at before update on public.newsletter_subscribers
  for each row execute function public.touch_updated_at();

create or replace function public.enforce_content_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_role text := public.current_app_role();
begin
  if app_role = 'admin' and new.status = old.status then
    return new;
  end if;
  if app_role = 'admin' and (
    (old.status = 'draft' and new.status = 'review') or
    (old.status = 'review' and new.status = 'approved') or
    (old.status = 'approved' and new.status = 'published') or
    (old.status = 'published' and new.status = 'archived') or
    (old.status = 'archived' and new.status = 'draft')
  ) then
    return new;
  end if;
  if app_role = 'editor'
    and old.status in ('draft', 'review')
    and new.status in ('draft', 'review') then
    return new;
  end if;
  if app_role = 'reviewer'
    and old.status = 'review'
    and new.status in ('review', 'approved')
    and new.kind = old.kind
    and new.slug = old.slug
    and new.title = old.title
    and new.excerpt = old.excerpt
    and new.body = old.body
    and new.sources = old.sources
    and new.medical_review_note is not distinct from old.medical_review_note
    and new.category_id is not distinct from old.category_id
    and new.cover_media_id is not distinct from old.cover_media_id
    and new.product_media_id is not distinct from old.product_media_id
    and new.price_minor is not distinct from old.price_minor
    and new.author_id is not distinct from old.author_id
    and new.submitted_by is not distinct from old.submitted_by
    and new.submitted_at is not distinct from old.submitted_at
    and new.approved_by is not distinct from old.approved_by
    and new.approved_at is not distinct from old.approved_at
    and new.published_at is not distinct from old.published_at
    and new.seo_title is not distinct from old.seo_title
    and new.seo_description is not distinct from old.seo_description
    and (
      (new.status = 'approved' and new.reviewed_by = auth.uid() and new.reviewed_at is not null and new.approved_by = auth.uid()) or
      (new.status = 'review' and new.reviewed_by is not distinct from old.reviewed_by and new.reviewed_at is not distinct from old.reviewed_at)
    ) then
    return new;
  end if;
  raise exception 'Invalid content workflow transition for role %', app_role
    using errcode = '42501';
end;
$$;

create trigger content_entries_enforce_workflow
  before update on public.content_entries
  for each row execute function public.enforce_content_workflow();

create or replace function public.audit_content_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.content_audit_log (content_id, actor_id, old_status, new_status, event)
    values (new.id, auth.uid(), null, new.status, 'created');
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.content_audit_log (content_id, actor_id, old_status, new_status, event)
    values (old.id, auth.uid(), old.status, null, 'deleted');
    return old;
  elsif old.status is distinct from new.status then
    insert into public.content_audit_log (content_id, actor_id, old_status, new_status, event)
    values (new.id, auth.uid(), old.status, new.status, 'transitioned');
  end if;
  return new;
end;
$$;

create trigger content_entries_audit
  after insert or update or delete on public.content_entries
  for each row execute function public.audit_content_workflow();

alter table public.categories enable row level security;
alter table public.media enable row level security;
alter table public.content_entries enable row level security;
alter table public.tags enable row level security;
alter table public.content_tags enable row level security;
alter table public.content_audit_log enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.book_orders enable row level security;

create policy "Public can read active categories" on public.categories
  for select to anon, authenticated using (is_active);
create policy "CMS can manage categories" on public.categories
  for all to authenticated using (public.has_cms_role(array['admin', 'editor']))
  with check (public.has_cms_role(array['admin', 'editor']));

create policy "Public can read published content" on public.content_entries
  for select to anon, authenticated using (status = 'published' and published_at <= now());
create policy "CMS roles can read content" on public.content_entries
  for select to authenticated using (public.has_cms_role(array['admin', 'editor', 'reviewer']));
create policy "Editors create drafts" on public.content_entries
  for insert to authenticated with check (
    public.has_cms_role(array['admin', 'editor']) and status = 'draft'
  );
create policy "Editors manage drafts and submit for review" on public.content_entries
  for update to authenticated using (
    public.has_cms_role(array['admin']) or
    (public.has_cms_role(array['editor']) and status in ('draft', 'review'))
  ) with check (
    public.has_cms_role(array['admin']) or
    (public.has_cms_role(array['editor']) and status in ('draft', 'review'))
  );
create policy "Reviewers review and approve content" on public.content_entries
  for update to authenticated using (
    public.has_cms_role(array['admin', 'reviewer']) and status in ('review', 'approved')
  ) with check (
    public.has_cms_role(array['admin']) or
    (public.has_cms_role(array['reviewer']) and status in ('review', 'approved'))
  );
create policy "Admins publish and archive content" on public.content_entries
  for update to authenticated using (public.has_cms_role(array['admin']))
  with check (public.has_cms_role(array['admin']));
create policy "Admins delete content" on public.content_entries
  for delete to authenticated using (public.has_cms_role(array['admin']));

create policy "Public can read tags" on public.tags for select to anon, authenticated using (true);
create policy "Editors manage tags" on public.tags for all to authenticated
  using (public.has_cms_role(array['admin', 'editor']))
  with check (public.has_cms_role(array['admin', 'editor']));
create policy "Public can read tags for published content" on public.content_tags
  for select to anon, authenticated using (
    exists (select 1 from public.content_entries c where c.id = content_id and c.status = 'published' and c.published_at <= now())
  );
create policy "Editors manage content tags" on public.content_tags for all to authenticated
  using (
    public.has_cms_role(array['admin']) or
    (public.has_cms_role(array['editor']) and exists (
      select 1 from public.content_entries c where c.id = content_id and c.status in ('draft', 'review')
    ))
  )
  with check (
    public.has_cms_role(array['admin']) or
    (public.has_cms_role(array['editor']) and exists (
      select 1 from public.content_entries c where c.id = content_id and c.status in ('draft', 'review')
    ))
  );
create policy "Admins can read workflow audit" on public.content_audit_log
  for select to authenticated using (public.has_cms_role(array['admin']));

create policy "CMS can manage media" on public.media for all to authenticated
  using (public.has_cms_role(array['admin', 'editor']))
  with check (
    public.has_cms_role(array['admin', 'editor']) and
    (uploaded_by = auth.uid() or public.has_cms_role(array['admin']))
  );
create policy "Public can read public media metadata" on public.media
  for select to anon, authenticated using (not is_private);

create policy "Users read own book orders" on public.book_orders
  for select to authenticated using (user_id = auth.uid());
create policy "Admins read all book orders" on public.book_orders
  for select to authenticated using (public.has_cms_role(array['admin']));

create policy "CMS can read subscribers" on public.newsletter_subscribers
  for select to authenticated using (public.has_cms_role(array['admin', 'editor']));

create or replace function public.replace_content_tags(p_content_id uuid, p_tag_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.content_tags where content_id = p_content_id;
  insert into public.content_tags (content_id, tag_id)
  select p_content_id, distinct_tag
  from (select distinct unnest(p_tag_ids) as distinct_tag) selected_tags;
end;
$$;

grant select on public.categories, public.content_entries, public.tags, public.content_tags, public.media
  to anon, authenticated;
grant select on public.content_audit_log to authenticated;
grant insert, update, delete on public.categories, public.content_entries, public.tags, public.content_tags, public.media
  to authenticated;
grant select on public.book_orders, public.newsletter_subscribers to authenticated;
grant all on public.categories, public.media, public.content_entries, public.tags, public.content_tags,
  public.content_audit_log, public.newsletter_subscribers, public.book_orders, public.edge_rate_limits to service_role;
revoke all on public.edge_rate_limits from anon, authenticated;
revoke all on function public.consume_edge_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_edge_rate_limit(text, integer, integer) to service_role;
grant execute on function public.replace_content_tags(uuid, uuid[]) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('health-media', 'health-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('digital-products', 'digital-products', false, 52428800, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Public reads health media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'health-media');
create policy "CMS uploads health media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'health-media' and public.has_cms_role(array['admin', 'editor'])
  );
create policy "CMS updates health media" on storage.objects
  for update to authenticated using (
    bucket_id = 'health-media' and public.has_cms_role(array['admin', 'editor'])
  ) with check (
    bucket_id = 'health-media' and public.has_cms_role(array['admin', 'editor'])
  );
create policy "Admins delete media" on storage.objects
  for delete to authenticated using (
    bucket_id in ('health-media', 'digital-products') and public.has_cms_role(array['admin'])
  );
create policy "CMS uploads digital products" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'digital-products' and public.has_cms_role(array['admin', 'editor'])
  );
