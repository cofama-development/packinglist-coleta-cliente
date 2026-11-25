import { ApiError } from '@/api/errors'
import type { Tables } from '@/types'
import { mockColetas, mockPackinglists, mockVolumes } from '@mocks'
import { delay } from './config'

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

// ---- "banco" em memória, persistido no localStorage para sobreviver a reloads ----
const COLETAS_KEY = 'pl:mock:coletas'

function loadColetas(): Coleta[] {
  try {
    const raw = localStorage.getItem(COLETAS_KEY)
    if (raw) return JSON.parse(raw) as Coleta[]
  } catch {
    /* usa o inicial */
  }
  return [...mockColetas]
}

function saveColetas(coletas: Coleta[]) {
  try {
    localStorage.setItem(COLETAS_KEY, JSON.stringify(coletas))
  } catch {
    throw new ApiError('Não foi possível salvar a coleta neste navegador.', 'UNKNOWN')
  }
}

/** Apaga as coletas salvas e volta ao estado inicial dos mocks. */
export function resetColetasMock() {
  try {
    localStorage.removeItem(COLETAS_KEY)
  } catch {
    /* ignora */
  }
}

// ---- consultas ----
export async function listPackinglistsDoCliente(clienteId: number): Promise<PackinglistResumo[]> {
  await delay()
  const coletas = loadColetas()
  return mockPackinglists
    .filter((p) => p.cliente_id === clienteId)
    .sort((a, b) => b.publicado_em.localeCompare(a.publicado_em))
    .map((p) => {
      const volumes = mockVolumes.filter((v) => v.packinglist_id === p.id && v.ativo)
      const coletados = volumes.filter((v) => coletas.some((c) => c.volume_id === v.id)).length
      return { ...p, total: volumes.length, coletados }
    })
}

export async function getPackinglistDetalhe(
  id: number,
  clienteId: number,
): Promise<PackinglistDetalhe> {
  await delay()
  const packinglist = mockPackinglists.find((p) => p.id === id && p.cliente_id === clienteId)
  // packinglist de outro cliente se comporta como inexistente (igual a RLS)
  if (!packinglist) throw new ApiError('Packinglist não encontrada.', 'NOT_FOUND')

  const coletas = loadColetas()
  const volumes = mockVolumes
    .filter((v) => v.packinglist_id === id && v.ativo)
    .sort((a, b) => (a.seq_volume ?? 0) - (b.seq_volume ?? 0))
    .map((v) => ({ ...v, coleta: coletas.find((c) => c.volume_id === v.id) ?? null }))

  return { packinglist, volumes }
}

// ---- coleta ----
export async function registrarColeta(params: {
  packinglistId: number
  clienteId: number
  userId: string
  qrCode: string
}): Promise<ResultadoColeta> {
  await delay(150)
  const qrCode = params.qrCode.trim()
  const volume = mockVolumes.find((v) => v.qr_code === qrCode && v.ativo)
  if (!volume) return { status: 'nao_encontrado' }

  const packinglistDoVolume = mockPackinglists.find((p) => p.id === volume.packinglist_id)
  // volume de outro cliente = "não encontrado" (não vaza informação)
  if (!packinglistDoVolume || packinglistDoVolume.cliente_id !== params.clienteId) {
    return { status: 'nao_encontrado' }
  }
  if (volume.packinglist_id !== params.packinglistId) {
    return { status: 'outra_packinglist', volume }
  }

  const coletas = loadColetas()
  const existente = coletas.find((c) => c.volume_id === volume.id)
  if (existente) return { status: 'ja_coletado', volume: { ...volume, coleta: existente } }

  const coleta: Coleta = {
    id: crypto.randomUUID(),
    volume_id: volume.id,
    user_id: params.userId,
    coletado_em: new Date().toISOString(),
  }
  saveColetas([...coletas, coleta])
  return { status: 'coletado', volume: { ...volume, coleta } }
}
