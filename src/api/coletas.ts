import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/types'
import { unwrap } from './errors'

export type Coleta = Tables<'coletas'>

export const listColetas = () =>
  unwrap<Coleta[]>(
    'Listar coletas',
    supabase.from('coletas').select('*').order('coletado_em', { ascending: false }),
  )

export const getColetaByVolume = (volumeId: number) =>
  unwrap<Coleta>(
    'Buscar coleta do volume',
    supabase.from('coletas').select('*').eq('volume_id', volumeId).single(),
  )

/** Registra a coleta de um volume (volume_id é único: coletar duas vezes gera CONFLICT). */
export const createColeta = (coleta: TablesInsert<'coletas'>) =>
  unwrap<Coleta>('Registrar coleta', supabase.from('coletas').insert(coleta).select().single())

export const deleteColeta = async (id: string) => {
  await unwrap('Excluir coleta', supabase.from('coletas').delete().eq('id', id).select().single())
}
