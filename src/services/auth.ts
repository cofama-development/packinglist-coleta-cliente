import { signIn as apiSignIn, signOut as apiSignOut, getSession as apiGetSession } from '@/api/auth'
import { ApiError } from '@/api/errors'
import { getCliente } from '@/api/clientes'
import { getPerfil } from '@/api/perfis'

export interface Session {
  userId: string
  email: string
  clienteId: number
  clienteNome: string
}

/** Autentica e carrega o perfil/cliente. Perfil inativo ou inexistente é bloqueado. */
export async function signIn(email: string, senha: string): Promise<Session> {
  const auth = await apiSignIn(email.trim(), senha)
  try {
    const perfil = await getPerfil(auth.user.id)
    if (!perfil.ativo) {
      throw new ApiError('Usuário inativo. Entre em contato com o suporte.', 'FORBIDDEN')
    }
    const cliente = await getCliente(perfil.cliente_id)
    return {
      userId: auth.user.id,
      email: auth.user.email ?? email,
      clienteId: perfil.cliente_id,
      clienteNome: cliente.nome,
    }
  } catch (err) {
    await apiSignOut().catch(() => {})
    if (err instanceof ApiError && err.code === 'NOT_FOUND') {
      throw new ApiError('Usuário sem cliente vinculado.', 'FORBIDDEN', err)
    }
    throw err
  }
}

/** Restaura a sessão (persistida pelo supabase-js) com os dados do perfil; null se não logado. */
export async function getSession(): Promise<Session | null> {
  const auth = await apiGetSession()
  if (!auth) return null
  try {
    const perfil = await getPerfil(auth.user.id)
    if (!perfil.ativo) {
      await apiSignOut().catch(() => {})
      return null
    }
    const cliente = await getCliente(perfil.cliente_id)
    return {
      userId: auth.user.id,
      email: auth.user.email ?? '',
      clienteId: perfil.cliente_id,
      clienteNome: cliente.nome,
    }
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'NOT_FOUND' || err.code === 'UNAUTHORIZED')) {
      return null
    }
    throw err
  }
}

export async function signOut(): Promise<void> {
  await apiSignOut()
}
