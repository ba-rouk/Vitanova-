alter table public.store_products
  add column if not exists is_home_featured boolean not null default false;

comment on column public.store_products.is_home_featured is
  'When true, the product cover image is eligible for the public Steptown Home swipe feed.';
