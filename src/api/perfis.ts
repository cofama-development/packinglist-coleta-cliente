import { supabase, type QueryData } from '@/lib/supabase'
import type { Tables, TablesInsert, TablesUpdate } from '@/types'
import { unwrap } from './errors'

export type Perfil = Tables<'perfis'>

export const listPerfis = () =>
  unwrap<Perfil[]>('Listar perfis', supabase.from('perfis').select('*'))

export const getPerfil = (userId: string) =>
  unwrap<Perfil>('Buscar perfil', supabase.from('perfis').select('*').eq('user_id', userId).single())

export const createPerfil = (perfil: TablesInsert<'perfis'>) =>
  unwrap<Perfil>('Criar perfil', supabase.from('perfis').insert(perfil).select().single())

export const updatePerfil = (userId: string, changes: TablesUpdate<'perfis'>) =>
  unwrap<Perfil>(
    'Atualizar perfil',
    supabase.from('perfis').update(changes).eq('user_id', userId).select().single(),
  )

/** Perfil e nome do cliente em uma única consulta. */
export const getPerfilComCliente = (userId: string) => {
  const query = supabase.from('perfis').select('*, clientes(nome)').eq('user_id', userId).single()
  return unwrap<QueryData<typeof query>>('Buscar perfil', query)
}
