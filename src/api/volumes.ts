import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert, TablesUpdate } from '@/types'
import { unwrap } from './errors'

export type Volume = Tables<'volumes'>

export const listVolumes = (packinglistId: number) =>
  unwrap<Volume[]>(
    'Listar volumes',
    supabase
      .from('volumes')
      .select('*')
      .eq('packinglist_id', packinglistId)
      .order('seq_volume', { ascending: true }),
  )

export const getVolume = (id: number) =>
  unwrap<Volume>('Buscar volume', supabase.from('volumes').select('*').eq('id', id).single())

export const getVolumeByQrCode = (qrCode: string) =>
  unwrap<Volume>(
    'Buscar volume por QR code',
    supabase.from('volumes').select('*').eq('qr_code', qrCode).single(),
  )

export const createVolume = (volume: TablesInsert<'volumes'>) =>
  unwrap<Volume>('Criar volume', supabase.from('volumes').insert(volume).select().single())

export const updateVolume = (id: number, changes: TablesUpdate<'volumes'>) =>
  unwrap<Volume>(
    'Atualizar volume',
    supabase.from('volumes').update(changes).eq('id', id).select().single(),
  )

export const deleteVolume = async (id: number) => {
  await unwrap('Excluir volume', supabase.from('volumes').delete().eq('id', id).select().single())
}
