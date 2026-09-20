-- Categorias iniciais da loja
insert into categories (name, slug) values
  ('Camisetas', 'camisetas'),
  ('Calças', 'calcas'),
  ('Vestidos', 'vestidos'),
  ('Moletons', 'moletons'),
  ('Acessórios', 'acessorios')
on conflict (slug) do nothing;

-- Para promover um usuário a administrador do painel, depois de ele se
-- cadastrar via Supabase Auth, rode (trocando o e-mail):
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'seu-email@exemplo.com');
