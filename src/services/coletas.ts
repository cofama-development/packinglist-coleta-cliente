import { ApiError } from '@/api/errors'
import { createColeta, listColetas } from '@/api/coletas'
import { getPackinglist, listPackinglists } from '@/api/packinglists'
import { getVolumeByQrCode, listVolumes } from '@/api/volumes'
import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types'

export type Packinglist = Tables<'packinglists'>
export type Volume = Tables<'volumes'>
export type Coleta = Tables<'coletas'>

export type VolumeComColeta = Volume & { coleta: Coleta | null }

export interface PackinglistResumo extends Packinglist {
  total: number
  coletados: number
}

export interface PackinglistDetalhe {
  packinglist: Packinglist
  volumes: VolumeComColeta[]
}

export type ResultadoColeta =
  | { status: 'coletado'; volume: VolumeComColeta }
  | { status: 'ja_coletado'; volume: VolumeComColeta }
  | { status: 'outra_packinglist'; volume: Volume }
  | { status: 'nao_encontrado' }
  | { status: 'packinglist_finalizada'; volume: Volume }

// O RLS já restringe tudo ao cliente do usuário logado; os filtros abaixo são apenas refinamento.

export async function listPackinglistsDoCliente(clienteId: number): Promise<PackinglistResumo[]> {
  const [packinglists, coletas] = await Promise.all([
    listPackinglists({ clienteId }),
    listColetas(),
  ])
  const ids = packinglists.map((p) => p.id)
  if (ids.length === 0) return []

  // uma consulta só para os volumes de todas as packinglists
  const { data, error } = await supabase
    .from('volumes')
    .select('id, packinglist_id')
    .in('packinglist_id', ids)
    .eq('ativo', true)
  if (error) throw new ApiError('Listar volumes: erro ao consultar.', 'UNKNOWN', error)

  const coletados = new Set(coletas.map((c) => c.volume_id))
  return packinglists.map((p) => {
    const volumes = (data ?? []).filter((v) => v.packinglist_id === p.id)
    return {
      ...p,
      total: volumes.length,
      coletados: volumes.filter((v) => coletados.has(v.id)).length,
    }
  })
}

export async function getPackinglistDetalhe(
  id: number,
  clienteId: number,
): Promise<PackinglistDetalhe> {
  const packinglist = await getPackinglist(id)
  if (packinglist.cliente_id !== clienteId) {
    throw new ApiError('Packinglist não encontrada.', 'NOT_FOUND')
  }
  const [volumes, coletas] = await Promise.all([listVolumes(id), listColetas()])
  const porVolume = new Map(coletas.map((c) => [c.volume_id, c]))

  return {
    packinglist,
    volumes: volumes
      .filter((v) => v.ativo)
      .map((v) => ({ ...v, coleta: porVolume.get(v.id) ?? null })),
  }
}

export async function registrarColeta(params: {
  packinglistId: number
  clienteId: number
  userId: string
  qrCode: string
}): Promise<ResultadoColeta> {
  const qrCode = params.qrCode.trim()

  let volume: Volume
  try {
    volume = await getVolumeByQrCode(qrCode)
  } catch (err) {
    // volume inexistente ou de outro cliente (RLS esconde): mesma resposta
    if (err instanceof ApiError && err.code === 'NOT_FOUND') return { status: 'nao_encontrado' }
    throw err
  }
  if (!volume.ativo) return { status: 'nao_encontrado' }
  if (volume.packinglist_id !== params.packinglistId) {
    return { status: 'outra_packinglist', volume }
  }

  const packinglist = await getPackinglist(params.packinglistId)
  if (packinglist.finalizado) return { status: 'packinglist_finalizada', volume }

  try {
    const coleta = await createColeta({ volume_id: volume.id, user_id: params.userId })
    return { status: 'coletado', volume: { ...volume, coleta } }
  } catch (err) {
    if (err instanceof ApiError && err.code === 'CONFLICT') {
      // volume_id é único: já existe coleta
      const coletas = await listColetas()
      const existente = coletas.find((c) => c.volume_id === volume.id)
      if (existente) return { status: 'ja_coletado', volume: { ...volume, coleta: existente } }
    }
    throw err
  }
}
