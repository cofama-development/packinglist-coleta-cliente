import type { Session } from '@supabase/supabase-js'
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
