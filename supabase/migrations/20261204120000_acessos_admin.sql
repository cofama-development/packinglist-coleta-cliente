-- Acessos de administrador pelo painel: perfis.role = 'Admin' e cliente opcional (vê todas as packinglists).
-- Depende de 20261203120000_perfis_role_admin (cliente_id opcional só para Admin e eh_admin() por perfis.role).
--
-- payload de criar e atualizar ganha "admin" (boolean); com admin = true, "cliente" é opcional e,
-- se vier, fica só como registro. A conta de quem chama (a do servidor do painel) não é listada nem
-- alterada por estas funções, para o painel não perder o próprio acesso.

drop function if exists public.listar_acessos_clientes(bigint, text, boolean);

create function public.listar_acessos_clientes(
  p_cliente_id bigint default null,
  p_busca text default null,
  p_ativo boolean default null
)
returns table (
  user_id uuid,
  nome text,
  email text,
  cliente_id bigint,
  cliente_nome text,
  admin boolean,
  ativo boolean,
  criado_em timestamptz,
  ultimo_acesso_em timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem gerenciar acessos' using errcode = '42501';
  end if;

  return query
  select p.user_id, u.raw_user_meta_data ->> 'nome', u.email::text, p.cliente_id::bigint,
         c.nome::text, p.role is not distinct from 'Admin'::public."User Role", p.ativo,
         u.created_at, u.last_sign_in_at
  from perfis p
  join auth.users u on u.id = p.user_id
  left join clientes c on c.id = p.cliente_id
  where coalesce(u.raw_app_meta_data ->> 'role', '') <> 'admin'
    and p.user_id <> auth.uid()
    and (p_cliente_id is null or p.cliente_id = p_cliente_id)
    and (p_ativo is null or p.ativo = p_ativo)
    and (
      p_busca is null
      or strpos(lower(coalesce(u.raw_user_meta_data ->> 'nome', '')), lower(p_busca)) > 0
      or strpos(lower(u.email), lower(p_busca)) > 0
    )
  order by p.role is not distinct from 'Admin'::public."User Role" desc, c.nome nulls first, u.email;
end;
$$;

create or replace function public.criar_acesso_cliente(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin boolean := coalesce((payload ->> 'admin')::boolean, false);
  v_cliente_id bigint := (payload -> 'cliente' ->> 'id')::bigint;
  v_cliente_nome text := nullif(trim(payload -> 'cliente' ->> 'nome'), '');
  v_nome text := nullif(trim(payload ->> 'nome'), '');
  v_email text := lower(nullif(trim(payload ->> 'email'), ''));
  v_senha text := payload ->> 'senha';
  v_ativo boolean := coalesce((payload ->> 'ativo')::boolean, true);
  v_user_id uuid;
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem gerenciar acessos' using errcode = '42501';
  end if;

  if v_nome is null or v_email is null
     or (v_cliente_id is null and not v_admin)
     or (v_cliente_id is not null and v_cliente_nome is null) then
    raise exception 'Dados do acesso incompletos';
  end if;

  if v_senha is null or length(v_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres';
  end if;

  if exists (
    select 1
    from auth.users u
    where lower(u.email) = v_email
      and (
        coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin'
        or exists (select 1 from perfis p where p.user_id = u.id)
      )
  ) then
    raise exception 'Já existe um usuário com este e-mail' using errcode = '23505';
  end if;

  -- Um usuário sem perfil é um acesso excluído que já tinha coletas: é reaproveitado
  select u.id into v_user_id from auth.users u where lower(u.email) = v_email limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    -- Os campos de token precisam ser '' (e não null) para o Auth aceitar o login
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    )
    values (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
      v_email, extensions.crypt(v_senha, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nome', v_nome),
      now(), now(), '', '', '', ''
    );
  else
    update auth.users u set
      encrypted_password = extensions.crypt(v_senha, extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(u.email_confirmed_at, now()),
      raw_user_meta_data =
        coalesce(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('nome', v_nome),
      updated_at = now()
    where u.id = v_user_id;
  end if;

  insert into auth.identities
    (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
  select gen_random_uuid(), v_user_id, v_user_id::text,
         jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
         'email', now(), now()
  where not exists (
    select 1 from auth.identities i where i.user_id = v_user_id and i.provider = 'email'
  );

  if v_cliente_id is not null then
    insert into clientes (id, nome)
    values (v_cliente_id, v_cliente_nome)
    on conflict (id) do update set nome = excluded.nome;
  end if;

  insert into perfis (user_id, cliente_id, ativo, role)
  values (v_user_id, v_cliente_id, v_ativo,
          case when v_admin then 'Admin' else 'Customer' end::public."User Role");

  return v_user_id;
end;
$$;

create or replace function public.atualizar_acesso_cliente(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := (payload ->> 'user_id')::uuid;
  v_admin boolean := coalesce((payload ->> 'admin')::boolean, false);
  v_cliente_id bigint := (payload -> 'cliente' ->> 'id')::bigint;
  v_cliente_nome text := nullif(trim(payload -> 'cliente' ->> 'nome'), '');
  v_nome text := nullif(trim(payload ->> 'nome'), '');
  v_email text := lower(nullif(trim(payload ->> 'email'), ''));
  v_senha text := nullif(payload ->> 'senha', '');
  v_ativo boolean := (payload ->> 'ativo')::boolean;
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem gerenciar acessos' using errcode = '42501';
  end if;

  if v_user_id is null or v_nome is null or v_email is null or v_ativo is null
     or (v_cliente_id is null and not v_admin)
     or (v_cliente_id is not null and v_cliente_nome is null) then
    raise exception 'Dados do acesso incompletos';
  end if;

  if length(v_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres';
  end if;

  if v_user_id = auth.uid() or not exists (
    select 1
    from perfis p
    join auth.users u on u.id = p.user_id
    where p.user_id = v_user_id
      and coalesce(u.raw_app_meta_data ->> 'role', '') <> 'admin'
  ) then
    raise exception 'Acesso não encontrado';
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> v_user_id) then
    raise exception 'Já existe um usuário com este e-mail' using errcode = '23505';
  end if;

  update auth.users u set
    email = v_email,
    encrypted_password = case
      when v_senha is null then u.encrypted_password
      else extensions.crypt(v_senha, extensions.gen_salt('bf', 10))
    end,
    raw_user_meta_data =
      coalesce(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('nome', v_nome),
    updated_at = now()
  where u.id = v_user_id;

  update auth.identities i set
    identity_data = i.identity_data || jsonb_build_object('email', v_email),
    updated_at = now()
  where i.user_id = v_user_id and i.provider = 'email';

  if v_cliente_id is not null then
    insert into clientes (id, nome)
    values (v_cliente_id, v_cliente_nome)
    on conflict (id) do update set nome = excluded.nome;
  end if;

  update perfis p set
    cliente_id = v_cliente_id,
    ativo = v_ativo,
    role = case
      when v_admin then 'Admin'::public."User Role"
      when p.role is not distinct from 'Admin'::public."User Role" then 'Customer'::public."User Role"
      else p.role
    end
  where p.user_id = v_user_id;

  -- Senha trocada ou acesso inativado: encerra as sessões abertas
  if v_senha is not null or not v_ativo then
    delete from auth.sessions s where s.user_id = v_user_id;
  end if;

  return v_user_id;
end;
$$;

create or replace function public.excluir_acesso_cliente(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem gerenciar acessos' using errcode = '42501';
  end if;

  if p_user_id = auth.uid() or not exists (
    select 1
    from perfis p
    join auth.users u on u.id = p.user_id
    where p.user_id = p_user_id
      and coalesce(u.raw_app_meta_data ->> 'role', '') <> 'admin'
  ) then
    raise exception 'Acesso não encontrado';
  end if;

  if exists (select 1 from coletas c where c.user_id = p_user_id) then
    -- As coletas apontam para o usuário e são histórico: remove só o vínculo e o login
    delete from perfis p where p.user_id = p_user_id;
    delete from auth.sessions s where s.user_id = p_user_id;
    update auth.users u set encrypted_password = '', updated_at = now() where u.id = p_user_id;
  else
    -- perfis, identidades e sessões saem em cascata
    delete from auth.users u where u.id = p_user_id;
  end if;
end;
$$;

revoke all on function public.listar_acessos_clientes(bigint, text, boolean) from public, anon;
grant execute on function public.listar_acessos_clientes(bigint, text, boolean) to authenticated;
