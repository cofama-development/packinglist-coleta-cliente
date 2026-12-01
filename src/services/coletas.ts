import { ApiError } from '@/api/errors'
import { createColeta, getColetaByVolume } from '@/api/coletas'
import {
  getPackinglist,
  getPackinglistComVolumes,
  listPackinglistsComVolumes,
} from '@/api/packinglists'
import { getVolume, getVolumeByQrCode } from '@/api/volumes'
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

export async function listPackinglists(): Promise<PackinglistResumo[]> {
  const packinglists = await listPackinglistsComVolumes()
  return packinglists.map(({ volumes, ...packinglist }) => ({
    ...packinglist,
    total: volumes.length,
    coletados: volumes.filter((v) => v.coletas).length,
  }))
}

export async function getPackinglistDetalhe(id: number): Promise<PackinglistDetalhe> {
  const { volumes, ...packinglist } = await getPackinglistComVolumes(id)
  return {
    packinglist,
    volumes: volumes.map(({ coletas, ...volume }) => ({ ...volume, coleta: coletas })),
  }
}

/** Insere a coleta; se o volume já tinha uma, devolve a existente. */
async function coletar(volume: Volume, userId: string): Promise<ResultadoColeta> {
  try {
    const coleta = await createColeta({ volume_id: volume.id, user_id: userId })
    return { status: 'coletado', volume: { ...volume, coleta } }
  } catch (err) {
    if (err instanceof ApiError && err.code === 'CONFLICT') {
      // volume_id é único: já existe coleta
      const existente = await getColetaByVolume(volume.id)
      return { status: 'ja_coletado', volume: { ...volume, coleta: existente } }
    }
    throw err
  }
}

export async function registrarColeta(params: {
  packinglistId: number
  userId: string
  /** conteúdo do QR code ou, na digitação manual, também o id do volume */
  codigo: string
  manual?: boolean
  /** volumes já carregados na tela, usados para evitar consultas */
  volumes: VolumeComColeta[]
}): Promise<ResultadoColeta> {
  const codigo = params.codigo.trim()
  // O id é o número impresso abaixo do QR code; a câmera continua exigindo o conteúdo completo.
  const volumeId = params.manual && /^\d{1,15}$/.test(codigo) ? Number(codigo) : null

  // Caminho rápido (volume desta tela): no máximo uma requisição. O RLS continua validando o INSERT.
  const conhecido = params.volumes.find((v) => v.qr_code === codigo || v.id === volumeId)
  if (conhecido) {
    if (conhecido.coleta) return { status: 'ja_coletado', volume: conhecido }
    try {
      return await coletar(conhecido, params.userId)
    } catch (err) {
      // recusado pelo RLS: algo mudou desde o carregamento; as consultas abaixo dizem o quê
      if (!(err instanceof ApiError && err.code === 'FORBIDDEN')) throw err
    }
  }

  let volume: Volume
  try {
    volume = await (volumeId === null ? getVolumeByQrCode(codigo) : getVolume(volumeId))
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

  return coletar(volume, params.userId)
}
