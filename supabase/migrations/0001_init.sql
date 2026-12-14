-- Abstract by Isabel — database schema
-- Run this once in Supabase → SQL Editor (or `supabase db push` with the CLI).

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Admins: who can manage the shop
-- ─────────────────────────────────────────────────────────────
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admins can see own row" on public.admins
  for select using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Catalog
-- ─────────────────────────────────────────────────────────────
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

do $$ begin
  create type public.artwork_status as enum ('available', 'reserved', 'sold', 'not_for_sale');
exception when duplicate_object then null; end $$;

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  series_id uuid references public.series (id) on delete set null,
  year int,
  medium text,
  width numeric,
  height numeric,
  depth numeric,
  unit text not null default 'in' check (unit in ('in', 'cm')),
  description text,
  tags text[] not null default '{}',
  price_cents int check (price_cents is null or price_cents >= 0),
  status public.artwork_status not null default 'available',
  sell_prints boolean not null default false,
  packed_weight_lb numeric,
  ships_in text default '5–7 business days',
  featured boolean not null default false,
  hidden boolean not null default false,
  published boolean not null default false,
  published_at timestamptz,
  public_at timestamptz,                 -- when it appears in shop listings (later than published_at for subscriber early access)
  email_subscribers_first boolean not null default false,
  subscribers_notified_at timestamptz,
  reserved_until timestamptz,            -- set while a buyer is in Stripe Checkout
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists artworks_listing_idx on public.artworks (published, hidden, public_at desc);
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at();

create table if not exists public.artwork_images (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  storage_path text not null,
  alt text,
  label text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists artwork_images_artwork_idx on public.artwork_images (artwork_id, sort);

create table if not exists public.print_variants (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  size_label text not null,
  edition_size int,
  price_cents int not null check (price_cents >= 0),
  stock int not null default 0 check (stock >= 0),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists print_variants_artwork_idx on public.print_variants (artwork_id, sort);

-- ─────────────────────────────────────────────────────────────
-- Sales, subscribers, commissions (written by the server with the service role)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  stripe_payment_intent text,
  email text,
  name text,
  amount_total_cents int,
  currency text default 'usd',
  shipping jsonb,
  status text not null default 'paid' check (status in ('paid', 'shipped', 'delivered', 'refunded', 'cancelled')),
  tracking text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  artwork_id uuid references public.artworks (id) on delete set null,
  print_variant_id uuid references public.print_variants (id) on delete set null,
  kind text not null check (kind in ('original', 'print')),
  title text not null,
  unit_amount_cents int not null,
  quantity int not null default 1
);

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  unsubscribe_token uuid not null default gen_random_uuid(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.commission_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  size text,
  budget text,
  timeline text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_conversation', 'accepted', 'declined', 'done')),
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- Visitors can read published work. Only admins can change anything.
-- Orders/subscribers/commissions are inserted by the server (service role bypasses RLS).
-- ─────────────────────────────────────────────────────────────
alter table public.series enable row level security;
alter table public.artworks enable row level security;
alter table public.artwork_images enable row level security;
alter table public.print_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.subscribers enable row level security;
alter table public.commission_requests enable row level security;

create policy "series readable" on public.series for select using (true);
create policy "series admin" on public.series for all using (public.is_admin()) with check (public.is_admin());

create policy "published artworks readable" on public.artworks for select using (published or public.is_admin());
create policy "artworks admin" on public.artworks for all using (public.is_admin()) with check (public.is_admin());

create policy "images readable" on public.artwork_images for select using (
  public.is_admin() or exists (select 1 from public.artworks a where a.id = artwork_id and a.published)
);
create policy "images admin" on public.artwork_images for all using (public.is_admin()) with check (public.is_admin());

create policy "variants readable" on public.print_variants for select using (
  public.is_admin() or exists (select 1 from public.artworks a where a.id = artwork_id and a.published)
);
create policy "variants admin" on public.print_variants for all using (public.is_admin()) with check (public.is_admin());

create policy "orders admin" on public.orders for all using (public.is_admin()) with check (public.is_admin());
create policy "order items admin" on public.order_items for all using (public.is_admin()) with check (public.is_admin());
create policy "subscribers admin" on public.subscribers for all using (public.is_admin()) with check (public.is_admin());
create policy "commissions admin" on public.commission_requests for all using (public.is_admin()) with check (public.is_admin());

-- ─────────────────────────────────────────────────────────────
-- Checkout helpers (called only by the server with the service role)
-- ─────────────────────────────────────────────────────────────

-- Atomically hold an original while the buyer is in checkout. Returns true if the hold was taken.
create or replace function public.reserve_original(p_artwork_id uuid, p_minutes int default 35)
returns boolean language plpgsql as $$
declare n int;
begin
  update public.artworks
     set status = 'reserved', reserved_until = now() + make_interval(mins => p_minutes)
   where id = p_artwork_id
     and published
     and price_cents is not null
     and (status = 'available' or (status = 'reserved' and reserved_until < now()));
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.release_original(p_artwork_id uuid)
returns void language sql as $$
  update public.artworks set status = 'available', reserved_until = null
   where id = p_artwork_id and status = 'reserved';
$$;

create or replace function public.mark_original_sold(p_artwork_id uuid)
returns void language sql as $$
  update public.artworks set status = 'sold', reserved_until = null where id = p_artwork_id;
$$;

create or replace function public.decrement_print_stock(p_variant_id uuid, p_qty int)
returns void language sql as $$
  update public.print_variants set stock = greatest(stock - p_qty, 0) where id = p_variant_id;
$$;

revoke execute on function public.reserve_original(uuid, int) from public, anon, authenticated;
revoke execute on function public.release_original(uuid) from public, anon, authenticated;
revoke execute on function public.mark_original_sold(uuid) from public, anon, authenticated;
revoke execute on function public.decrement_print_stock(uuid, int) from public, anon, authenticated;
grant execute on function public.reserve_original(uuid, int) to service_role;
grant execute on function public.release_original(uuid) to service_role;
grant execute on function public.mark_original_sold(uuid) to service_role;
grant execute on function public.decrement_print_stock(uuid, int) to service_role;

-- ─────────────────────────────────────────────────────────────
-- Storage bucket for artwork photos (public read, admin write)
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artwork-images', 'artwork-images', true, 26214400, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "artwork images public read" on storage.objects
  for select using (bucket_id = 'artwork-images');
create policy "artwork images admin insert" on storage.objects
  for insert with check (bucket_id = 'artwork-images' and public.is_admin());
create policy "artwork images admin update" on storage.objects
  for update using (bucket_id = 'artwork-images' and public.is_admin());
create policy "artwork images admin delete" on storage.objects
  for delete using (bucket_id = 'artwork-images' and public.is_admin());

-- ─────────────────────────────────────────────────────────────
-- Starter series (edit or delete in the admin)
-- ─────────────────────────────────────────────────────────────
insert into public.series (name, slug, sort) values
  ('Tidewater', 'tidewater', 1),
  ('Desert Light', 'desert-light', 2),
  ('Interiors', 'interiors', 3)
on conflict do nothing;
