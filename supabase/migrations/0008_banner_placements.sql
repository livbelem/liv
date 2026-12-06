-- Banners por local da vitrine (estrutura de loja grande) + arte separada para celular.
--
-- Locais:
--   announcement   faixa de avisos no topo (só texto + link, sem imagem)
--   hero           carrossel principal da home
--   home_grid      banners secundários lado a lado na home
--   home_middle    banner largo no meio da home
--   category_tile  foto do círculo de categoria na home (precisa de category_id)
--   category_top   banner no topo da página da categoria (precisa de category_id)

alter table banners
  add column if not exists placement text not null default 'hero',
  add column if not exists mobile_image_url text;

-- banners que já existiam: os de categoria eram "topo da categoria"
update banners set placement = 'category_top' where category_id is not null and placement = 'hero';

alter table banners drop constraint if exists banners_placement_check;
alter table banners add constraint banners_placement_check check (
  placement in ('announcement', 'hero', 'home_grid', 'home_middle', 'category_tile', 'category_top')
);

-- locais de categoria precisam de uma categoria; os da home não podem ter
alter table banners drop constraint if exists banners_placement_category_check;
alter table banners add constraint banners_placement_category_check check (
  (placement in ('category_tile', 'category_top')) = (category_id is not null)
);

create index if not exists banners_placement_position_idx on banners (placement, position);
