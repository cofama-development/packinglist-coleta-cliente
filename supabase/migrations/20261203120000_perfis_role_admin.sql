-- Administrador definido por perfis.role, sem precisar de vínculo com um cliente.
-- O role authenticated continua sem UPDATE em perfis: ninguém altera o próprio role.

alter table public.perfis alter column cliente_id drop not null;

-- Só o administrador pode ficar sem cliente
alter table public.perfis add constraint perfis_cliente_obrigatorio
  check (cliente_id is not null or role is not distinct from 'Admin'::public."User Role");

-- As políticas de RLS e as funções do painel usam eh_admin().
-- security definer: a consulta a perfis não passa pelo RLS (evita recursão).
create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or exists (
      select 1 from perfis p
      where p.user_id = auth.uid() and p.ativo and p.role = 'Admin'::public."User Role"
    )
$$;
