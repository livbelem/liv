-- Funções transacionais para movimentação de estoque.
-- security definer + checagem explícita de papel, porque RPCs do PostgREST
-- ficam expostas para qualquer client com a anon/authenticated key.

-- ---------- movimentação genérica de estoque ----------

create function public.fn_register_stock_movement(
  p_variant_id uuid,
  p_type text,
  p_quantity int,
  p_note text default null,
  p_reference_type text default 'manual',
  p_reference_id uuid default null
)
returns public.stock_movements
language plpgsql
security definer set search_path = public
as $$
declare
  v_movement public.stock_movements;
  v_new_stock int;
begin
  if not (auth.role() = 'service_role' or public.is_admin()) then
    raise exception 'forbidden';
  end if;

  if p_type not in ('entrada', 'saida', 'compra', 'venda', 'ajuste', 'devolucao') then
    raise exception 'invalid movement type: %', p_type;
  end if;

  if p_type in ('entrada', 'compra', 'devolucao') and p_quantity <= 0 then
    raise exception 'quantity must be positive for type %', p_type;
  end if;

  if p_type in ('saida', 'venda') and p_quantity >= 0 then
    raise exception 'quantity must be negative for type %', p_type;
  end if;

  update public.product_variants
    set stock_quantity = stock_quantity + p_quantity
    where id = p_variant_id
    returning stock_quantity into v_new_stock;

  if v_new_stock is null then
    raise exception 'variant not found: %', p_variant_id;
  end if;

  if v_new_stock < 0 then
    raise exception 'insufficient stock for variant %', p_variant_id;
  end if;

  insert into public.stock_movements (variant_id, type, quantity, reference_type, reference_id, note, created_by)
  values (p_variant_id, p_type, p_quantity, p_reference_type, p_reference_id, p_note, auth.uid())
  returning * into v_movement;

  return v_movement;
end;
$$;

-- ---------- receber uma compra (dá entrada em todos os itens) ----------

create function public.fn_receive_purchase(p_purchase_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_item record;
begin
  if not (auth.role() = 'service_role' or public.is_admin()) then
    raise exception 'forbidden';
  end if;

  if exists (select 1 from public.purchases where id = p_purchase_id and status = 'received') then
    raise exception 'purchase already received';
  end if;

  for v_item in
    select variant_id, quantity from public.purchase_items where purchase_id = p_purchase_id
  loop
    perform public.fn_register_stock_movement(
      v_item.variant_id, 'compra', v_item.quantity,
      'Recebimento de compra', 'purchase', p_purchase_id
    );
  end loop;

  update public.purchases
    set status = 'received', received_at = now()
    where id = p_purchase_id;
end;
$$;

-- ---------- confirmar pagamento de um pedido (webhook Mercado Pago) ----------

create function public.fn_confirm_order_payment(
  p_order_id uuid,
  p_mp_payment_id text,
  p_payment_method text default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_item record;
  v_already_approved boolean;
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
        payment_method = coalesce(p_payment_method, payment_method)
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
end;
$$;

-- ---------- marcar pagamento como rejeitado/cancelado/estornado ----------

create function public.fn_set_order_payment_status(
  p_order_id uuid,
  p_payment_status text,
  p_order_status text
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'forbidden';
  end if;

  if p_payment_status not in ('pending', 'rejected', 'refunded', 'cancelled') then
    raise exception 'invalid payment status: %', p_payment_status;
  end if;

  update public.orders
    set payment_status = p_payment_status,
        status = p_order_status
    where id = p_order_id
    and payment_status <> 'approved'; -- nunca sobrescreve um pedido já pago
end;
$$;
