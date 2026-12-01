-- Campo calculado "email" em perfis: o PostgREST não expõe auth.users, então a função
-- permite pedir o e-mail na própria consulta, com .select('*, email').
-- Só admin vê o e-mail dos outros; os demais usuários veem apenas o próprio.

create or replace function public.email(perfil public.perfis)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.email::text
  from auth.users u
  where u.id = perfil.user_id
    and (public.eh_admin() or u.id = auth.uid())
$$;

revoke all on function public.email(public.perfis) from public, anon;
grant execute on function public.email(public.perfis) to authenticated;
