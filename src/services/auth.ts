import { signIn as apiSignIn, signOut as apiSignOut, getSession as apiGetSession } from '@/api/auth'
import { ApiError } from '@/api/errors'
import { getPerfilComCliente } from '@/api/perfis'

export interface Session {
  userId: string
  email: string
  clienteId: number
  clienteNome: string
}

// Os loaders das rotas pedem a sessão em paralelo: o cache evita consultas repetidas ao perfil.
// O TTL curto garante que um usuário desativado seja percebido (o RLS já bloqueia os dados).
const CACHE_TTL_MS = 60_000
let cache: { userId: string; at: number; session: Promise<Session> } | null = null

async function fetchSession(userId: string, email: string): Promise<Session> {
  const perfil = await getPerfilComCliente(userId)
  if (!perfil.ativo) {
    throw new ApiError('Usuário inativo. Entre em contato com o suporte.', 'FORBIDDEN')
  }
  return {
    userId,
    email,
    clienteId: perfil.cliente_id,
    clienteNome: perfil.clientes.nome,
  }
}

function loadSession(userId: string, email: string): Promise<Session> {
  if (cache && cache.userId === userId && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.session
  }
  const session = fetchSession(userId, email)
  const entry = { userId, at: Date.now(), session }
  cache = entry
  session.catch(() => {
    if (cache === entry) cache = null
  })
  return session
}

/** Autentica e carrega o perfil/cliente. Perfil inativo ou inexistente é bloqueado. */
export async function signIn(email: string, senha: string): Promise<Session> {
  const auth = await apiSignIn(email.trim(), senha)
  try {
    return await loadSession(auth.user.id, auth.user.email ?? email)
  } catch (err) {
    await signOut().catch(() => {})
    if (err instanceof ApiError && err.code === 'NOT_FOUND') {
      throw new ApiError('Usuário sem cliente vinculado.', 'FORBIDDEN', err)
    }
    throw err
  }
}

/** Restaura a sessão (persistida pelo auth-js) com os dados do perfil; null se não logado. */
export async function getSession(): Promise<Session | null> {
  const auth = await apiGetSession()
  if (!auth) return null
  try {
    return await loadSession(auth.user.id, auth.user.email ?? '')
  } catch (err) {
    if (err instanceof ApiError && err.code === 'FORBIDDEN') {
      await signOut().catch(() => {})
      return null
    }
    if (err instanceof ApiError && (err.code === 'NOT_FOUND' || err.code === 'UNAUTHORIZED')) {
      return null
    }
    throw err
  }
}

/** Há login salvo no navegador? Leitura local, sem esperar a consulta do perfil. */
export async function temLoginSalvo(): Promise<boolean> {
  return (await apiGetSession()) !== null
}

export async function signOut(): Promise<void> {
  cache = null
  await apiSignOut()
}
