-- One customer rating per product. The anonymous role can read only
-- product_id/rating; authenticated customers can read their own row only.
create table if not exists public.store_product_ratings (
  product_id uuid not null references public.store_products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (product_id, user_id)
);

alter table public.store_product_ratings enable row level security;

drop policy if exists "Public can read product rating values" on public.store_product_ratings;
create policy "Public can read product rating values"
  on public.store_product_ratings for select
  to anon
  using (true);

drop policy if exists "Customers can read their own product ratings" on public.store_product_ratings;
create policy "Customers can read their own product ratings"
  on public.store_product_ratings for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Customers can submit their own product ratings" on public.store_product_ratings;
create policy "Customers can submit their own product ratings"
  on public.store_product_ratings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Customers can update their own product ratings" on public.store_product_ratings;
create policy "Customers can update their own product ratings"
  on public.store_product_ratings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select (product_id, rating) on public.store_product_ratings to anon;
grant select, insert, update on public.store_product_ratings to authenticated;

-- This aggregate view is replaced by the server-side aggregate in the next
-- migration so public reads never require a SECURITY DEFINER view.
create or replace view public.store_product_rating_summary
with (security_invoker = false)
as
select
  product_id,
  count(*)::integer as rating_count,
  round(avg(rating)::numeric, 1) as average_rating
from public.store_product_ratings
group by product_id;

grant select on public.store_product_rating_summary to anon, authenticated;
comment on table public.store_product_ratings is
  'One customer rating per product. Public access exposes rating values only; customer identities are owner-scoped by RLS.';
comment on view public.store_product_rating_summary is
  'Public product rating averages and counts; customer identities are never exposed.';
