import type { Tables } from '@/types'

export const mockPackinglists: Tables<'packinglists'>[] = [
  {
    id: 1001, cliente_id: 1, invoice: 'NF-45872', local_destino: 'Campinas - SP',
    meio_transporte: 'Rodoviário', dt_criacao: '2026-11-10', finalizado: true,
    publicado_em: '2026-11-12T14:30:00Z',
  },
  {
    id: 1002, cliente_id: 1, invoice: 'NF-45901', local_destino: 'Sorocaba - SP',
    meio_transporte: 'Rodoviário', dt_criacao: '2026-11-15', finalizado: true,
    publicado_em: '2026-11-17T09:10:00Z',
  },
  {
    id: 1003, cliente_id: 1, invoice: 'NF-46010', local_destino: 'Santos - SP',
    meio_transporte: 'Marítimo', dt_criacao: '2026-11-20', finalizado: true,
    publicado_em: '2026-11-22T16:45:00Z',
  },
  {
    id: 2001, cliente_id: 2, invoice: 'NF-47001', local_destino: 'Curitiba - PR',
    meio_transporte: 'Aéreo', dt_criacao: '2026-11-18', finalizado: true,
    publicado_em: '2026-11-19T11:00:00Z',
  },
]
