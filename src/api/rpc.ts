import { supabase } from '@/lib/supabase'
import { toApiError } from './errors'

/** Retorna o id do cliente vinculado ao usuário logado. */
export async function getMeuClienteId(): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('meu_cliente_id')
    if (error) throw error
    return data
  } catch (err) {
    throw toApiError(err, 'Obter cliente do usuário')
  }
}

export async function ehAdmin(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('eh_admin')
    if (error) throw error
    return data
  } catch (err) {
    throw toApiError(err, 'Verificar permissão de admin')
  }
}
