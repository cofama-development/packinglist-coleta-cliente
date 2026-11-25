-- Seed de demonstração (equivale aos antigos /mocks). Idempotente: pode ser executado mais de uma vez.
-- Executar com: supabase db query --remote=<ref> --file supabase/seed.sql
-- ATENÇÃO: cria usuários com senha de demonstração (123456). Troque/remova antes de uso real.
begin;

-- ---------- clientes ----------
insert into public.clientes (id, nome) values
  (1, 'Metalúrgica Alfa'),
  (2, 'Indústria Beta')
on conflict (id) do nothing;

-- ---------- usuários (auth) ----------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       crypt('123456', gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nome', u.nome),
       now(), now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'alfa@cliente.com',    'Maria Silva'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'beta@cliente.com',    'João Souza'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'inativo@cliente.com', 'Usuário Inativo')
) as u(id, email, nome)
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email in ('alfa@cliente.com', 'beta@cliente.com', 'inativo@cliente.com')
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- ---------- perfis ----------
insert into public.perfis (user_id, cliente_id, ativo) values
  ('11111111-1111-4111-8111-111111111111', 1, true),
  ('22222222-2222-4222-8222-222222222222', 2, true),
  ('33333333-3333-4333-8333-333333333333', 1, false)
on conflict (user_id) do nothing;

-- ---------- packinglists ----------
-- finalizado = true bloqueia novas coletas (RLS de coletas). A 1003 já está 100% coletada.
insert into public.packinglists (id, cliente_id, invoice, local_destino, meio_transporte, dt_criacao, finalizado, publicado_em) values
  (1001, 1, 'NF-45872', 'Campinas - SP', 'Rodoviário', '2026-11-10', false, '2026-11-12T14:30:00Z'),
  (1002, 1, 'NF-45901', 'Sorocaba - SP',  'Rodoviário', '2026-11-15', false, '2026-11-17T09:10:00Z'),
  (1003, 1, 'NF-46010', 'Santos - SP',    'Marítimo',   '2026-11-20', true,  '2026-11-22T16:45:00Z'),
  (2001, 2, 'NF-47001', 'Curitiba - PR',  'Aéreo',      '2026-11-18', false, '2026-11-19T11:00:00Z')
on conflict (id) do nothing;

-- ---------- volumes ----------
insert into public.volumes (id, packinglist_id, seq_volume, volume, qr_code, produto, numero_serie, ordem_producao, quantidade_itens, ativo)
select v.first_id + i - 1, v.pl, i, i || '/' || v.qtd,
       'PL' || v.pl || '-V' || lpad(i::text, 3, '0'),
       (array['Motor Elétrico 5CV','Painel de Controle','Bomba Centrífuga','Válvula Esfera 2"','Redutor de Velocidade','Inversor de Frequência'])[((i - 1) % 6) + 1],
       'SN-' || v.pl || '-' || lpad(i::text, 3, '0'),
       'OP-' || (v.pl * 10 + ((i - 1) % 3)),
       ((i - 1) % 4) + 1,
       true
from (values (1, 1001, 6), (101, 1002, 4), (201, 1003, 3), (301, 2001, 3)) as v(first_id, pl, qtd),
     generate_series(1, v.qtd) as i
on conflict (id) do nothing;

-- ---------- coletas iniciais ----------
insert into public.coletas (id, volume_id, user_id, coletado_em) values
  ('c0000000-0000-4000-8000-000000000001', 1,   '11111111-1111-4111-8111-111111111111', '2026-11-23T10:15:00Z'),
  ('c0000000-0000-4000-8000-000000000002', 2,   '11111111-1111-4111-8111-111111111111', '2026-11-23T10:16:30Z'),
  ('c0000000-0000-4000-8000-000000000003', 201, '11111111-1111-4111-8111-111111111111', '2026-11-24T08:40:00Z'),
  ('c0000000-0000-4000-8000-000000000004', 202, '11111111-1111-4111-8111-111111111111', '2026-11-24T08:41:00Z'),
  ('c0000000-0000-4000-8000-000000000005', 203, '11111111-1111-4111-8111-111111111111', '2026-11-24T08:42:00Z')
on conflict (id) do nothing;

commit;
