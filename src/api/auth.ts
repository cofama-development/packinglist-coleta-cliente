import type { Session } from '@supabase/auth-js'
import { supabase } from '@/lib/supabase'
import { ApiError, toApiError } from './errors'

export async function signIn(email: string, password: string): Promise<Session> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      // credenciais erradas voltam como 400; normaliza para UNAUTHORIZED
      if (error.status === 400) {
        throw new ApiError('Entrar: e-mail ou senha inválidos.', 'UNAUTHORIZED', error)
      }
      throw error
    }
    return data.session
  } catch (err) {
    throw toApiError(err, 'Entrar')
  }
}

export async function signOut(): Promise<void> {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  } catch (err) {
    throw toApiError(err, 'Sair')
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    return data.session
  } catch (err) {
    throw toApiError(err, 'Obter sessão')
  }
}

/** Troca a senha do usuário logado e marca no user_metadata que a senha padrão já foi trocada. */
export async function updatePassword(password: string): Promise<void> {
  try {
    const { error } = await supabase.auth.updateUser({
      password,
      data: { senha_alterada: true },
    })
    if (error) {
      if (error.code === 'same_password') {
        throw new ApiError('A nova senha deve ser diferente da atual.', 'INVALID', error)
      }
      if (error.code === 'weak_password') {
        throw new ApiError('Senha muito fraca. Escolha uma senha mais forte.', 'INVALID', error)
      }
      throw error
    }
  } catch (err) {
    throw toApiError(err, 'Alterar senha')
  }
}
