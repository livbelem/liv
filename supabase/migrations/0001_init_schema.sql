-- LIV Moda Casual — schema inicial (fase 1: catálogo, estoque, pedidos)
create extension if not exists "pgcrypto";

-- ---------- catálogo ----------

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  category_id uuid references categories(id) on delete set null,
  base_price numeric(10,2) not null check (base_price >= 0),
  compare_at_price numeric(10,2),
  status text not null default 'active' check (status in ('active', 'draft', 'archived')),
  cover_image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_id_idx on products(category_id);
create index products_status_idx on products(status);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  position int not null default 0
);

create index product_images_product_id_idx on product_images(product_id);

-- grade de tamanho x cor
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text not null,
  color_name text not null,
  color_hex text,
  sku text unique,
  price_override numeric(10,2),
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  low_stock_threshold int not null default 5,
  created_at timestamptz not null default now(),
  unique (product_id, size, color_name)
);

create index product_variants_product_id_idx on product_variants(product_id);

-- ---------- fornecedores e compras ----------

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references suppliers(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'received', 'cancelled')),
  notes text,
  total numeric(10,2) not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  received_at timestamptz
);

create table purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchases(id) on delete cascade,
  variant_id uuid not null references product_variants(id) on delete restrict,
  quantity int not null check (quantity > 0),
  unit_cost numeric(10,2) not null check (unit_cost >= 0)
);

create index purchase_items_purchase_id_idx on purchase_items(purchase_id);

-- ---------- estoque (ledger auditável) ----------

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  type text not null check (type in ('entrada', 'saida', 'compra', 'venda', 'ajuste', 'devolucao')),
  quantity int not null, -- sinal: positivo entra em estoque, negativo sai
  reference_type text check (reference_type in ('purchase', 'order', 'manual')),
  reference_id uuid,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index stock_movements_variant_id_idx on stock_movements(variant_id);
create index stock_movements_created_at_idx on stock_movements(created_at desc);

-- ---------- pedidos ----------

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity,
  customer_name text not null,
  email text not null,
  phone text,
  shipping_address jsonb not null,
  status text not null default 'aguardando_pagamento'
    check (status in ('aguardando_pagamento', 'pago', 'em_preparacao', 'enviado', 'entregue', 'cancelado')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'approved', 'rejected', 'refunded', 'cancelled')),
  payment_method text,
  mp_preference_id text,
  mp_payment_id text,
  subtotal numeric(10,2) not null,
  shipping_cost numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_created_at_idx on orders(created_at desc);
create index orders_payment_status_idx on orders(payment_status);
create index orders_mp_preference_id_idx on orders(mp_preference_id);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid references product_variants(id) on delete set null,
  product_name text not null,
  size text not null,
  color_name text not null,
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null
);

create index order_items_order_id_idx on order_items(order_id);

-- ---------- perfis / papéis ----------

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);

-- cria automaticamente um profile (role=customer) para todo novo usuário do Supabase Auth
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- updated_at automático
create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at
  before update on products
  for each row execute procedure public.set_updated_at();

create trigger orders_set_updated_at
  before update on orders
  for each row execute procedure public.set_updated_at();
