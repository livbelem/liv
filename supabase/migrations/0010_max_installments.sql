-- Parcelamento com juros: o cliente pode parcelar qualquer valor no cartão até
-- max_installments. As faixas de installment_rules continuam sendo as parcelas
-- anunciadas como sem juros (quem assume os juros é definido na conta do Mercado Pago).

alter table store_settings
  add column if not exists max_installments smallint not null default 12;

alter table store_settings drop constraint if exists store_settings_max_installments_check;
alter table store_settings add constraint store_settings_max_installments_check
  check (max_installments between 1 and 12);
