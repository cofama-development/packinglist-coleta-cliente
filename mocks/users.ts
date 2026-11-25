import type { Tables } from '@/types'

/** Usuários de demonstração (equivalem a auth.users + perfis no Supabase). */
export interface MockUser {
  id: string
  email: string
  senha: string
  nome: string
}

export const mockUsers: MockUser[] = [
  { id: '11111111-1111-4111-8111-111111111111', email: 'alfa@cliente.com', senha: '123456', nome: 'Maria Silva' },
  { id: '22222222-2222-4222-8222-222222222222', email: 'beta@cliente.com', senha: '123456', nome: 'João Souza' },
  { id: '33333333-3333-4333-8333-333333333333', email: 'inativo@cliente.com', senha: '123456', nome: 'Usuário Inativo' },
]

export const mockPerfis: Tables<'perfis'>[] = [
  { user_id: mockUsers[0].id, cliente_id: 1, ativo: true },
  { user_id: mockUsers[1].id, cliente_id: 2, ativo: true },
  { user_id: mockUsers[2].id, cliente_id: 1, ativo: false },
]
