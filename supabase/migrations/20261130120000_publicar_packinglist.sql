-- Publicação de uma packinglist pelo painel administrativo.
-- O role authenticated continua sem INSERT/UPDATE nas tabelas: a escrita passa só por esta função,
-- que exige admin (eh_admin()) e grava tudo em uma única transação. Reenviar atualiza os dados.
--
-- payload:
--   { "cliente":      { "id", "nome" },
--     "packinglist":  { "id", "invoice", "local_destino", "meio_transporte", "dt_criacao", "finalizado" },
--     "volumes":      [ { "id", "seq_volume", "volume", "qr_code", "produto",
--                         "numero_serie", "ordem_producao", "quantidade_itens" } ] }

create or replace function public.publicar_packinglist(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cliente_id bigint := (payload -> 'cliente' ->> 'id')::bigint;
  v_cliente_nome text := payload -> 'cliente' ->> 'nome';
  v_packinglist_id bigint := (payload -> 'packinglist' ->> 'id')::bigint;
  v_volumes jsonb := payload -> 'volumes';
  v_desativados integer;
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem publicar packinglists' using errcode = '42501';
  end if;

  if v_cliente_id is null or v_cliente_nome is null or v_packinglist_id is null
     or jsonb_typeof(v_volumes) is distinct from 'array' or jsonb_array_length(v_volumes) = 0 then
    raise exception 'Dados da packinglist incompletos';
  end if;

  -- Trocar o cliente depois de haver coletas entregaria o histórico de um cliente a outro
  if exists (
    select 1
    from packinglists p
    join volumes v on v.packinglist_id = p.id
    join coletas c on c.volume_id = v.id
    where p.id = v_packinglist_id and p.cliente_id <> v_cliente_id
  ) then
    raise exception 'A packinglist já tem coletas de outro cliente e não pode mudar de cliente';
  end if;

  if exists (
    select 1
    from volumes v
    join jsonb_to_recordset(v_volumes) as n(id bigint) on n.id = v.id
    where v.packinglist_id <> v_packinglist_id
  ) then
    raise exception 'Há volumes já publicados em outra packinglist';
  end if;

  insert into clientes (id, nome)
  values (v_cliente_id, v_cliente_nome)
  on conflict (id) do update set nome = excluded.nome;

  insert into packinglists
    (id, cliente_id, invoice, local_destino, meio_transporte, dt_criacao, finalizado, publicado_em)
  select v_packinglist_id, v_cliente_id, n.invoice, n.local_destino, n.meio_transporte,
         n.dt_criacao, coalesce(n.finalizado, false), now()
  from jsonb_to_record(payload -> 'packinglist') as n(
    invoice text, local_destino text, meio_transporte text, dt_criacao timestamptz, finalizado boolean
  )
  on conflict (id) do update set
    cliente_id = excluded.cliente_id,
    invoice = excluded.invoice,
    local_destino = excluded.local_destino,
    meio_transporte = excluded.meio_transporte,
    dt_criacao = excluded.dt_criacao,
    finalizado = excluded.finalizado,
    publicado_em = excluded.publicado_em;

  insert into volumes
    (id, packinglist_id, seq_volume, volume, qr_code, produto, numero_serie, ordem_producao,
     quantidade_itens, ativo)
  select n.id, v_packinglist_id, n.seq_volume, n.volume, n.qr_code, n.produto, n.numero_serie,
         n.ordem_producao, n.quantidade_itens, true
  from jsonb_to_recordset(v_volumes) as n(
    id bigint, seq_volume integer, volume text, qr_code text, produto text, numero_serie text,
    ordem_producao text, quantidade_itens integer
  )
  on conflict (id) do update set
    seq_volume = excluded.seq_volume,
    volume = excluded.volume,
    qr_code = excluded.qr_code,
    produto = excluded.produto,
    numero_serie = excluded.numero_serie,
    ordem_producao = excluded.ordem_producao,
    quantidade_itens = excluded.quantidade_itens,
    ativo = true;

  -- Volumes que saíram da packinglist são inativados (apagar perderia as coletas)
  update volumes v set ativo = false
  where v.packinglist_id = v_packinglist_id
    and v.ativo
    and not exists (
      select 1 from jsonb_to_recordset(v_volumes) as n(id bigint) where n.id = v.id
    );
  get diagnostics v_desativados = row_count;

  return jsonb_build_object(
    'volumes', jsonb_array_length(v_volumes),
    'volumes_desativados', v_desativados
  );
end;
$$;

revoke all on function public.publicar_packinglist(jsonb) from public, anon;
grant execute on function public.publicar_packinglist(jsonb) to authenticated;
