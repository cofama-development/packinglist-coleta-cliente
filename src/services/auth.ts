import { ApiError } from '@/api/errors'
import { mockClientes, mockPerfis, mockUsers } from '@mocks'
import { delay } from './config'

export interface Session {
  userId: string
  email: string
  nome: string
  clienteId: number
  clienteNome: string
}

const KEY = 'pl:session'

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export async function signIn(email: string, senha: string): Promise<Session> {
  await delay()
  const user = mockUsers.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.senha === senha,
  )
  if (!user) throw new ApiError('E-mail ou senha inválidos.', 'UNAUTHORIZED')

  const perfil = mockPerfis.find((p) => p.user_id === user.id)
  if (!perfil || !perfil.ativo) {
    throw new ApiError('Usuário inativo ou sem cliente vinculado.', 'FORBIDDEN')
  }

  const cliente = mockClientes.find((c) => c.id === perfil.cliente_id)
  const session: Session = {
    userId: user.id,
    email: user.email,
    nome: user.nome,
    clienteId: perfil.cliente_id,
    clienteNome: cliente?.nome ?? '',
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    throw new ApiError('Não foi possível salvar a sessão neste navegador.', 'UNKNOWN')
  }
  return session
}

export function signOut(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignora */
  }
}
