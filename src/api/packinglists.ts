import { supabase } from '@/lib/supabase'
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
