import type { Tables } from '@/types'

const produtos = [
  'Motor Elétrico 5CV',
  'Painel de Controle',
  'Bomba Centrífuga',
  'Válvula Esfera 2"',
  'Redutor de Velocidade',
  'Inversor de Frequência',
]

const pad = (n: number) => String(n).padStart(3, '0')

function gerarVolumes(
  primeiroId: number,
  packinglistId: number,
  quantidade: number,
): Tables<'volumes'>[] {
  return Array.from({ length: quantidade }, (_, i) => ({
    id: primeiroId + i,
    packinglist_id: packinglistId,
    seq_volume: i + 1,
    volume: `${i + 1}/${quantidade}`,
    // Conteúdo do QR code de cada volume
    qr_code: `PL${packinglistId}-V${pad(i + 1)}`,
    produto: produtos[i % produtos.length],
    numero_serie: `SN-${packinglistId}-${pad(i + 1)}`,
    ordem_producao: `OP-${packinglistId * 10 + (i % 3)}`,
    quantidade_itens: (i % 4) + 1,
    ativo: true,
  }))
}

export const mockVolumes: Tables<'volumes'>[] = [
  ...gerarVolumes(1, 1001, 6),
  ...gerarVolumes(101, 1002, 4),
  ...gerarVolumes(201, 1003, 3),
  ...gerarVolumes(301, 2001, 3),
]
