alter table public.store_products
  add column if not exists description_1 text,
  add column if not exists description_2 text,
  add column if not exists description_3 text;

alter table public.store_products
  add constraint store_products_description_1_length
    check (description_1 is null or char_length(description_1) <= 120),
  add constraint store_products_description_2_length
    check (description_2 is null or char_length(description_2) <= 120),
  add constraint store_products_description_3_length
    check (description_3 is null or char_length(description_3) <= 120);
