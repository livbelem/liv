-- Financeiro: contas a pagar/receber, categorias e automação a partir de pedidos e compras.

-- ---------- categorias ----------

create table financial_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('receita', 'despesa')),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (name, kind)
);

insert into financial_categories (name, kind, is_system) values
  ('Vendas online', 'receita', true),
  ('Outras receitas', 'receita', false),
  ('Compras de mercadoria', 'despesa', true),
  ('Taxas Mercado Pago', 'despesa', true),
  ('Aluguel', 'despesa', false),
  ('Salários e pró-labore', 'despesa', false),
  ('Marketing e anúncios', 'despesa', false),
  ('Embalagens e frete', 'despesa', false),
  ('Impostos', 'despesa', false),
  ('Software e assinaturas', 'despesa', false),
  ('Outras despesas', 'despesa', false)
on conflict (name, kind) do nothing;

-- ---------- lançamentos ----------

create table financial_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('receber', 'pagar')),
  description text not null,
  category_id uuid references financial_categories(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  due_date date not null,
  paid_at timestamptz,
  status text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  origin text not null default 'manual' check (origin in ('manual', 'order', 'purchase', 'mp_fee')),
  reference_id uuid,
  counterparty text,
  notes text,
  installment_group_id uuid,
  installment_number int,
  installment_total int,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((status = 'paid') = (paid_at is not null))
);

create index financial_entries_kind_status_due_idx on financial_entries(kind, status, due_date);
create index financial_entries_paid_at_idx on financial_entries(paid_at);

-- lançamentos automáticos são idempotentes (o webhook pode repetir)
create unique index financial_entries_auto_uniq
  on financial_entries(origin, reference_id)
  where origin <> 'manual';

-- ---------- colunas novas ----------

alter table orders
  add column mp_fee numeric(10,2),
  add column mp_net_amount numeric(10,2),
  add column mp_release_date date;

alter table purchases add column payment_due_date date;

-- ---------- RLS: só admin ----------

alter table financial_categories enable row level security;
create policy "financial categories are admin only"
  on financial_categories for all
  using (public.is_admin())
  with check (public.is_admin());

alter table financial_entries enable row level security;
create policy "financial entries are admin only"
  on financial_entries for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- pedido pago: estoque + recebimento + taxa (atômico) ----------

drop function public.fn_confirm_order_payment(uuid, text, text);

create function public.fn_confirm_order_payment(
  p_order_id uuid,
  p_mp_payment_id text,
  p_payment_method text default null,
  p_fee numeric default null,
  p_net numeric default null,
  p_release_date date default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_item record;
  v_order record;
  v_already_approved boolean;
  v_due date;
  v_paid boolean;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.role() <> 'service_role' then
    raise exception 'forbidden';
  end if;

  select (payment_status = 'approved') into v_already_approved
  from public.orders where id = p_order_id;

  if v_already_approved is null then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_already_approved then
    return; -- idempotente: webhook pode chegar mais de uma vez
  end if;

  update public.orders
    set payment_status = 'approved',
        status = 'pago',
        mp_payment_id = p_mp_payment_id,
        payment_method = coalesce(p_payment_method, payment_method),
        mp_fee = p_fee,
        mp_net_amount = p_net,
        mp_release_date = p_release_date
    where id = p_order_id;

  for v_item in
    select variant_id, quantity from public.order_items
    where order_id = p_order_id and variant_id is not null
  loop
    perform public.fn_register_stock_movement(
      v_item.variant_id, 'venda', -v_item.quantity,
      'Venda — pedido', 'order', p_order_id
    );
  end loop;

  select order_number, customer_name, total into v_order
  from public.orders where id = p_order_id;

  v_due := coalesce(p_release_date, v_today);
  v_paid := v_due <= v_today;

  insert into public.financial_entries
    (kind, description, category_id, amount, due_date, status, paid_at, origin, reference_id, counterparty)
  values (
    'receber',
    'Pedido #' || v_order.order_number,
    (select id from public.financial_categories where name = 'Vendas online' and kind = 'receita'),
    v_order.total,
    v_due,
    case when v_paid then 'paid' else 'open' end,
    case when v_paid then (v_due + time '12:00') at time zone 'America/Sao_Paulo' end,
    'order', p_order_id, v_order.customer_name
  )
  on conflict (origin, reference_id) where origin <> 'manual' do nothing;

  if coalesce(p_fee, 0) > 0 then
    insert into public.financial_entries
      (kind, description, category_id, amount, due_date, status, paid_at, origin, reference_id, counterparty)
    values (
      'pagar',
      'Taxa Mercado Pago — Pedido #' || v_order.order_number,
      (select id from public.financial_categories where name = 'Taxas Mercado Pago' and kind = 'despesa'),
      p_fee,
      v_due,
      case when v_paid then 'paid' else 'open' end,
      case when v_paid then (v_due + time '12:00') at time zone 'America/Sao_Paulo' end,
      'mp_fee', p_order_id, 'Mercado Pago'
    )
    on conflict (origin, reference_id) where origin <> 'manual' do nothing;
  end if;
end;
$$;

-- ---------- liquidação automática de repasses vencidos ----------

create function public.fn_settle_due_entries()
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  v_count int;
begin
  if not (auth.role() = 'service_role' or public.is_admin()) then
    raise exception 'forbidden';
  end if;

  update public.financial_entries
    set status = 'paid',
        paid_at = (due_date + time '12:00') at time zone 'America/Sao_Paulo'
    where status = 'open'
      and origin in ('order', 'mp_fee')
      and due_date <= (now() at time zone 'America/Sao_Paulo')::date;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------- compra a fornecedor gera conta a pagar ----------

create function public.trg_purchase_payable()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.financial_entries
      (kind, description, category_id, amount, due_date, origin, reference_id, counterparty, created_by)
    values (
      'pagar',
      'Compra de mercadoria',
      (select id from public.financial_categories where name = 'Compras de mercadoria' and kind = 'despesa'),
      greatest(new.total, 0.01),
      coalesce(new.payment_due_date, (now() at time zone 'America/Sao_Paulo')::date),
      'purchase', new.id,
      (select name from public.suppliers where id = new.supplier_id),
      new.created_by
    )
    on conflict (origin, reference_id) where origin <> 'manual' do nothing;
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.financial_entries
      set status = 'cancelled'
      where origin = 'purchase' and reference_id = new.id and status = 'open';
  end if;
  return new;
end;
$$;

create trigger purchases_create_payable
  after insert or update of status on purchases
  for each row execute procedure public.trg_purchase_payable();

-- compras já existentes
insert into financial_entries
  (kind, description, category_id, amount, due_date, origin, reference_id, counterparty, created_by)
select
  'pagar',
  'Compra de mercadoria',
  (select id from financial_categories where name = 'Compras de mercadoria' and kind = 'despesa'),
  greatest(p.total, 0.01),
  coalesce(p.payment_due_date, p.created_at::date),
  'purchase', p.id,
  (select name from suppliers where id = p.supplier_id),
  p.created_by
from purchases p
where p.status <> 'cancelled'
on conflict (origin, reference_id) where origin <> 'manual' do nothing;
