-- Privilégios mínimos para o app (PostgREST) funcionar. O isolamento por cliente continua no RLS.
-- anon não recebe nada; sem UPDATE/DELETE.
grant usage on schema public to authenticated;

grant select on public.clientes, public.perfis, public.packinglists, public.volumes, public.coletas
  to authenticated;

grant insert on public.coletas to authenticated;
