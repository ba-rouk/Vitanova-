-- Keep the exposed ratings table RLS-only; the application computes
-- aggregate counts server-side using the anon role's limited column grants.
drop view if exists public.store_product_rating_summary;
create index if not exists store_product_ratings_user_id_idx
  on public.store_product_ratings(user_id);
