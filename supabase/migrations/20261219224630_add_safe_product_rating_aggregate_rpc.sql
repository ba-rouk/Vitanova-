create or replace function public.get_store_product_rating_summary(p_product_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'product_id', p_product_id,
    'rating_count', count(*)::integer,
    'average_rating',
      case
        when count(*) = 0 then null
        else round(avg(r.rating)::numeric, 1)
      end
  )
  from public.store_product_ratings as r
  where r.product_id = p_product_id;
$$;

revoke all on function public.get_store_product_rating_summary(uuid) from public;
grant execute on function public.get_store_product_rating_summary(uuid) to anon, authenticated;

comment on function public.get_store_product_rating_summary(uuid) is
  'Returns only a public product rating average and count. Runs with caller privileges and the table RLS policies.';
