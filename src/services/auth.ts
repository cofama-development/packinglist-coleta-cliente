import type { User } from '@supabase/auth-js'
import {
  signIn as apiSignIn,
  signOut as apiSignOut,
  getSession as apiGetSession,
  updatePassword as apiUpdatePassword,
} from '@/api/auth'
import { ApiError } from '@/api/errors'
import { getPerfilComCliente } from '@/api/perfis'

export interface Session {
  userId: string
  email: string
  admin: boolean
  /** null para administrador, que não é restrito a um cliente. */
  clienteId: number | null
  clienteNome: string
  /** true enquanto o usuário ainda usa a senha padrão definida pelo painel administrativo. */
  precisaTrocarSenha: boolean
}

// Os loaders das rotas pedem a sessão em paralelo: o cache evita consultas repetidas ao perfil.
// O TTL curto garante que um usuário desativado seja percebido (o RLS já bloqueia os dados).
const CACHE_TTL_MS = 60_000
let cache: { userId: string; at: number; session: Promise<Session> } | null = null

type Perfil = Awaited<ReturnType<typeof getPerfilComCliente>>

// Mesma regra do eh_admin() no banco: perfis.role ou app_metadata, nenhum editável pelo próprio usuário.
const ehAdmin = (user: User, perfil: Perfil | null) =>
  user.app_metadata.role === 'admin' || perfil?.role === 'Admin'

/** Perfil do usuário; o administrador pode não ter um (não precisa de cliente vinculado). */
async function buscarPerfil(user: User) {
  try {
    return await getPerfilComCliente(user.id)
  } catch (err) {
    if (ehAdmin(user, null) && err instanceof ApiError && err.code === 'NOT_FOUND') return null
    throw err
  }
}

async function fetchSession(user: User): Promise<Session> {
  const perfil = await buscarPerfil(user)
  if (perfil && !perfil.ativo) {
    throw new ApiError('Usuário inativo. Entre em contato com o suporte.', 'FORBIDDEN')
  }
  const admin = ehAdmin(user, perfil)
  if (!admin && perfil?.cliente_id == null) {
    throw new ApiError('Usuário sem cliente vinculado.', 'FORBIDDEN')
  }
  return {
    userId: user.id,
    email: user.email ?? '',
    admin,
    clienteId: admin ? null : (perfil?.cliente_id ?? null),
    clienteNome: admin ? 'Administrador' : (perfil?.clientes?.nome ?? ''),
    // user_metadata é editável pelo próprio usuário: serve só para lembrar, não é controle de acesso
    precisaTrocarSenha: user.user_metadata?.senha_alterada !== true,
  }
}

function loadSession(user: User): Promise<Session> {
  if (cache && cache.userId === user.id && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.session
  }
  const session = fetchSession(user)
  const entry = { userId: user.id, at: Date.now(), session }
  cache = entry
  session.catch(() => {
    if (cache === entry) cache = null
  })
  return session
}

/** Autentica e carrega o perfil/cliente. Perfil inativo é bloqueado; inexistente, só para não admin. */
export async function signIn(email: string, senha: string): Promise<Session> {
  const auth = await apiSignIn(email.trim(), senha)
  try {
    return await loadSession(auth.user)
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
    return await loadSession(auth.user)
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

/** Define a nova senha (substitui a padrão) e invalida o cache para a sessão refletir a troca. */
export async function alterarSenha(novaSenha: string): Promise<void> {
  await apiUpdatePassword(novaSenha)
  cache = null
}
