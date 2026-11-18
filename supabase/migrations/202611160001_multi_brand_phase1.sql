create extension if not exists pgcrypto;

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  description text,
  theme text not null default 'sage',
  is_active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint brands_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table public.authors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  display_name text not null,
  biography text,
  avatar_path text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint authors_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.authors(id) on delete set null,
  content_type text not null check (content_type in ('book', 'article', 'resource', 'music')),
  slug text not null unique,
  title text not null,
  summary text,
  body text,
  cover_path text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_items_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint published_content_has_date check (status <> 'published' or published_at is not null)
);

create table public.content_brands (
  content_id uuid not null references public.content_items(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (content_id, brand_id)
);

create index brands_active_order_idx
  on public.brands (sort_order, name)
  where is_active;

create index content_items_published_idx
  on public.content_items (content_type, published_at desc)
  where status = 'published';

create index content_items_author_published_idx
  on public.content_items (author_id, published_at desc)
  where status = 'published';

create index content_brands_brand_content_idx
  on public.content_brands (brand_id, content_id);

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'platform_role') = 'admin',
    false
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists brands_set_updated_at on public.brands;
create trigger brands_set_updated_at
  before update on public.brands
  for each row execute function public.set_updated_at();

drop trigger if exists authors_set_updated_at on public.authors;
create trigger authors_set_updated_at
  before update on public.authors
  for each row execute function public.set_updated_at();

drop trigger if exists content_items_set_updated_at on public.content_items;
create trigger content_items_set_updated_at
  before update on public.content_items
  for each row execute function public.set_updated_at();

alter table public.brands enable row level security;
alter table public.authors enable row level security;
alter table public.content_items enable row level security;
alter table public.content_brands enable row level security;

create policy "Public can read active brands"
  on public.brands for select to anon, authenticated
  using (is_active);

create policy "Admins can manage brands"
  on public.brands for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

create policy "Public can read public authors"
  on public.authors for select to anon, authenticated
  using (is_public);

create policy "Admins can manage authors"
  on public.authors for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

create policy "Public can read published content"
  on public.content_items for select to anon, authenticated
  using (status = 'published' and published_at <= now());

create policy "Admins can manage content"
  on public.content_items for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

create policy "Public can read published brand content links"
  on public.content_brands for select to anon, authenticated
  using (
    exists (
      select 1
      from public.content_items ci
      join public.brands b on b.id = content_brands.brand_id
      where ci.id = content_brands.content_id
        and ci.status = 'published'
        and ci.published_at <= now()
        and b.is_active
    )
  );

create policy "Admins can manage brand content links"
  on public.content_brands for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

grant select on public.brands, public.authors, public.content_items, public.content_brands
  to anon, authenticated;
grant insert, update, delete on public.brands, public.authors, public.content_items, public.content_brands
  to authenticated;

insert into public.brands (slug, name, tagline, description, theme, sort_order)
values
  ('dr-maryann', 'Dr. Maryann Lawani', 'Health, wellness & medical education', 'Books, articles, resources, and consultation information.', 'sage', 1),
  ('victor', 'Victor Lawani', 'Personal growth, books & music', 'Personal growth, Finding Your Edge, writing, and music.', 'plum', 2)
on conflict (slug) do update
set name = excluded.name,
    tagline = excluded.tagline,
    description = excluded.description,
    theme = excluded.theme,
    sort_order = excluded.sort_order;

insert into public.authors (slug, display_name, is_public)
values
  ('dr-maryann-lawani', 'Dr. Maryann Lawani', true),
  ('victor-lawani', 'Victor Lawani', true)
on conflict (slug) do update
set display_name = excluded.display_name,
    is_public = excluded.is_public;

insert into public.content_items (
  author_id, content_type, slug, title, summary, status, is_featured, published_at
)
select a.id, 'book', 'igniting-your-edge', 'Igniting Your Edge',
       'A personal-growth book by Victor Lawani.', 'published', true, now()
from public.authors a
where a.slug = 'victor-lawani'
on conflict (slug) do update
set author_id = excluded.author_id,
    title = excluded.title,
    summary = excluded.summary,
    status = excluded.status,
    is_featured = excluded.is_featured;

insert into public.content_brands (content_id, brand_id)
select ci.id, b.id
from public.content_items ci
join public.brands b on b.slug = 'victor'
where ci.slug = 'igniting-your-edge'
on conflict (content_id, brand_id) do nothing;
