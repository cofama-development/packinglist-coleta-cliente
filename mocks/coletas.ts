import type { Tables } from '@/types'
import { mockUsers } from './users'

/** Coletas já existentes no "banco" ao abrir o app pela primeira vez. */
export const mockColetas: Tables<'coletas'>[] = [
  { id: 'c0000000-0000-4000-8000-000000000001', volume_id: 1, user_id: mockUsers[0].id, coletado_em: '2026-11-23T10:15:00Z' },
  { id: 'c0000000-0000-4000-8000-000000000002', volume_id: 2, user_id: mockUsers[0].id, coletado_em: '2026-11-23T10:16:30Z' },
  { id: 'c0000000-0000-4000-8000-000000000003', volume_id: 201, user_id: mockUsers[0].id, coletado_em: '2026-11-24T08:40:00Z' },
  { id: 'c0000000-0000-4000-8000-000000000004', volume_id: 202, user_id: mockUsers[0].id, coletado_em: '2026-11-24T08:41:00Z' },
  { id: 'c0000000-0000-4000-8000-000000000005', volume_id: 203, user_id: mockUsers[0].id, coletado_em: '2026-11-24T08:42:00Z' },
]
