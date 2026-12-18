-- Condições de pagamento e frete configuráveis pelo painel (Painel → Pagamentos).
--
-- store_settings: uma única linha (id = 1) com
--   free_shipping_min       frete grátis a partir deste valor em produtos
--   shipping_cost           frete cobrado abaixo dele
--   pix_discount_percent    desconto no Pix (%)
--   installment_rules       parcelas liberadas por valor da compra:
--                           [{"min_amount": 98, "installments": 2}, ...]
--                           abaixo da menor faixa: só à vista (1x)
--   installments_interest_free  só muda o texto ("sem juros"); quem assume os
--                           juros é configurado na conta do Mercado Pago
--
-- orders ganha:
--   discount        desconto aplicado (Pix). total = subtotal - discount + shipping_cost
--   payment_option  o que o cliente escolheu no checkout: 'pix' ou 'cartao'

create table if not exists store_settings (
  id smallint primary key default 1 check (id = 1),
  free_shipping_min numeric(10,2) not null default 150 check (free_shipping_min >= 0),
  shipping_cost numeric(10,2) not null default 24.90 check (shipping_cost >= 0),
  pix_discount_percent numeric(5,2) not null default 10
    check (pix_discount_percent >= 0 and pix_discount_percent <= 50),
  installment_rules jsonb not null
    default '[{"min_amount": 98, "installments": 2}, {"min_amount": 147, "installments": 3}]'::jsonb
    check (jsonb_typeof(installment_rules) = 'array'),
  installments_interest_free boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into store_settings (id) values (1) on conflict (id) do nothing;

alter table store_settings enable row level security;

drop policy if exists "store settings are public" on store_settings;
create policy "store settings are public"
  on store_settings for select
  using (true);

drop policy if exists "store settings are updatable by admins" on store_settings;
create policy "store settings are updatable by admins"
  on store_settings for update
  using (public.is_admin())
  with check (public.is_admin());

grant select on store_settings to anon, authenticated;
grant update on store_settings to authenticated;

alter table orders
  add column if not exists discount numeric(10,2) not null default 0,
  add column if not exists payment_option text;

alter table orders drop constraint if exists orders_discount_check;
alter table orders add constraint orders_discount_check check (discount >= 0);

alter table orders drop constraint if exists orders_payment_option_check;
alter table orders add constraint orders_payment_option_check
  check (payment_option is null or payment_option in ('pix', 'cartao'));
