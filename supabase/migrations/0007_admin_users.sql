-- Gestão de usuários do painel: ativar/desativar acesso e proteção de papel.

-- ---------- status do usuário ----------

alter table profiles
  add column if not exists active boolean not null default true;

-- admin desativado perde o acesso a tudo que depende de is_admin() (RLS e funções)
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active
  );
$$;

-- ---------- proteção: ninguém altera o próprio papel/status ----------
-- A policy "users update their own profile" permite que o usuário edite o
-- próprio perfil; sem esta trava, qualquer conta criada com a chave pública
-- poderia se promover a admin. Papel e status só mudam pelo servidor
-- (service role) ou pelo SQL Editor.

create or replace function public.trg_profiles_protect_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.active is distinct from old.active)
     and coalesce(auth.role(), '') in ('authenticated', 'anon') then
    raise exception 'forbidden: role/active can only be changed by the server';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on profiles;
create trigger profiles_protect_role
  before update on profiles
  for each row execute procedure public.trg_profiles_protect_role();
