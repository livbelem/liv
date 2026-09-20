-- Storage (fotos de produto por cor + banners) e tabela de banners.

-- ---------- buckets ----------

insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('banners', 'banners', true)
on conflict (id) do nothing;

create policy "product images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'product-images');

create policy "product images are writable by admins"
  on storage.objects for all
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "banner images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'banners');

create policy "banner images are writable by admins"
  on storage.objects for all
  using (bucket_id = 'banners' and public.is_admin())
  with check (bucket_id = 'banners' and public.is_admin());

-- ---------- fotos por cor ----------

alter table product_images add column color_name text;
comment on column product_images.color_name is
  'null = foto geral do produto; preenchido = foto específica dessa cor (grade e PDP)';

-- ---------- banners ----------

create table banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  link_url text,
  category_id uuid references categories(id) on delete cascade,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index banners_category_id_idx on banners(category_id);
create index banners_position_idx on banners(position);

alter table banners enable row level security;

create policy "active banners are publicly readable"
  on banners for select
  using (active or public.is_admin());

create policy "banners are editable by admins"
  on banners for all
  using (public.is_admin())
  with check (public.is_admin());
