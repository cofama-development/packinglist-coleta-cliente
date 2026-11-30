import { supabase, type QueryData } from '@/lib/supabase'
import type { Tables, TablesInsert, TablesUpdate } from '@/types'
import { unwrap } from './errors'

export type Packinglist = Tables<'packinglists'>

export const listPackinglists = (filters?: { clienteId?: number; finalizado?: boolean }) => {
  let query = supabase.from('packinglists').select('*').order('publicado_em', { ascending: false })
  if (filters?.clienteId !== undefined) query = query.eq('cliente_id', filters.clienteId)
  if (filters?.finalizado !== undefined) query = query.eq('finalizado', filters.finalizado)
  return unwrap<Packinglist[]>('Listar packinglists', query)
}

export const getPackinglist = (id: number) =>
  unwrap<Packinglist>(
    'Buscar packinglist',
    supabase.from('packinglists').select('*').eq('id', id).single(),
  )

export const createPackinglist = (packinglist: TablesInsert<'packinglists'>) =>
  unwrap<Packinglist>(
    'Criar packinglist',
    supabase.from('packinglists').insert(packinglist).select().single(),
  )

export const updatePackinglist = (id: number, changes: TablesUpdate<'packinglists'>) =>
  unwrap<Packinglist>(
    'Atualizar packinglist',
    supabase.from('packinglists').update(changes).eq('id', id).select().single(),
  )

export const deletePackinglist = async (id: number) => {
  await unwrap(
    'Excluir packinglist',
    supabase.from('packinglists').delete().eq('id', id).select().single(),
  )
}

/** Packinglists visíveis ao usuário (RLS) já com os volumes ativos e suas coletas (uma única consulta). */
export const listPackinglistsComVolumes = () => {
  const query = supabase
    .from('packinglists')
    .select('*, volumes(id, coletas(id))')
    .eq('volumes.ativo', true)
    .order('publicado_em', { ascending: false })
  return unwrap<QueryData<typeof query>>('Listar packinglists', query)
}

/** Packinglist com os volumes ativos (ordenados) e a coleta de cada um (uma única consulta). */
export const getPackinglistComVolumes = (id: number) => {
  const query = supabase
    .from('packinglists')
    .select('*, volumes(*, coletas(*))')
    .eq('id', id)
    .eq('volumes.ativo', true)
    .order('seq_volume', { referencedTable: 'volumes', ascending: true })
    .single()
  return unwrap<QueryData<typeof query>>('Buscar packinglist', query)
}
