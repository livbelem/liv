-- Row Level Security — leitura pública do catálogo, escrita restrita a admins.
-- Pedidos/estoque/compras só são gravados pela service role (rotas server-side),
-- e lidos pelo painel admin autenticado.

create function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- categories
alter table categories enable row level security;

create policy "categories are publicly readable"
  on categories for select
  using (true);

create policy "categories are editable by admins"
  on categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- products
alter table products enable row level security;

create policy "active products are publicly readable"
  on products for select
  using (status = 'active' or public.is_admin());

create policy "products are editable by admins"
  on products for all
  using (public.is_admin())
  with check (public.is_admin());

-- product_images
alter table product_images enable row level security;

create policy "product images are publicly readable"
  on product_images for select
  using (true);

create policy "product images are editable by admins"
  on product_images for all
  using (public.is_admin())
  with check (public.is_admin());

-- product_variants
alter table product_variants enable row level security;

create policy "product variants are publicly readable"
  on product_variants for select
  using (true);

create policy "product variants are editable by admins"
  on product_variants for all
  using (public.is_admin())
  with check (public.is_admin());

-- suppliers
alter table suppliers enable row level security;

create policy "suppliers are admin only"
  on suppliers for all
  using (public.is_admin())
  with check (public.is_admin());

-- purchases / purchase_items
alter table purchases enable row level security;

create policy "purchases are admin only"
  on purchases for all
  using (public.is_admin())
  with check (public.is_admin());

alter table purchase_items enable row level security;

create policy "purchase items are admin only"
  on purchase_items for all
  using (public.is_admin())
  with check (public.is_admin());

-- stock_movements
alter table stock_movements enable row level security;

create policy "stock movements are admin only"
  on stock_movements for all
  using (public.is_admin())
  with check (public.is_admin());

-- orders / order_items — sem policy de select pública: o checkout usa a
-- service role (bypassa RLS); o painel admin lê como usuário admin.
alter table orders enable row level security;

create policy "orders are readable by admins"
  on orders for select
  using (public.is_admin());

create policy "orders are updatable by admins"
  on orders for update
  using (public.is_admin())
  with check (public.is_admin());

alter table order_items enable row level security;

create policy "order items are readable by admins"
  on order_items for select
  using (public.is_admin());

-- profiles
alter table profiles enable row level security;

create policy "users read their own profile"
  on profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "users update their own profile"
  on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
