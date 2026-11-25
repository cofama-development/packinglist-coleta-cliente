import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert, TablesUpdate } from '@/types'
import { unwrap } from './errors'

export type Cliente = Tables<'clientes'>

export const listClientes = () =>
  unwrap<Cliente[]>('Listar clientes', supabase.from('clientes').select('*').order('nome'))

export const getCliente = (id: number) =>
  unwrap<Cliente>('Buscar cliente', supabase.from('clientes').select('*').eq('id', id).single())

export const createCliente = (cliente: TablesInsert<'clientes'>) =>
  unwrap<Cliente>('Criar cliente', supabase.from('clientes').insert(cliente).select().single())

export const updateCliente = (id: number, changes: TablesUpdate<'clientes'>) =>
  unwrap<Cliente>(
    'Atualizar cliente',
    supabase.from('clientes').update(changes).eq('id', id).select().single(),
  )

export const deleteCliente = async (id: number) => {
  await unwrap('Excluir cliente', supabase.from('clientes').delete().eq('id', id).select().single())
}
