import type { AuthError } from '@supabase/auth-js'
import type { PostgrestError } from '@supabase/postgrest-js'

export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'INVALID'
  | 'NETWORK'
  | 'UNKNOWN'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly details?: unknown

  constructor(message: string, code: ApiErrorCode = 'UNKNOWN', details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.details = details
  }
}

type SupabaseError = PostgrestError | AuthError

function mapCode(error: SupabaseError): ApiErrorCode {
  const code = 'code' in error ? String(error.code ?? '') : ''
  const status = 'status' in error ? error.status : undefined

  if (code === 'PGRST116') return 'NOT_FOUND' // .single() sem resultado
  if (code === '23505') return 'CONFLICT' // unique violation
  if (code === '23503' || code === '23502' || code === '22P02') return 'INVALID' // fk / not null / formato
  if (code === '42501' || status === 403) return 'FORBIDDEN' // RLS / sem permissão
  if (status === 401 || code === 'PGRST301') return 'UNAUTHORIZED'
  if (/failed to fetch|network/i.test(error.message)) return 'NETWORK'
  return 'UNKNOWN'
}

const MESSAGES: Record<ApiErrorCode, string> = {
  NOT_FOUND: 'Registro não encontrado.',
  UNAUTHORIZED: 'Sessão expirada ou usuário não autenticado.',
  FORBIDDEN: 'Você não tem permissão para esta ação.',
  CONFLICT: 'Já existe um registro com esses dados.',
  INVALID: 'Dados inválidos.',
  NETWORK: 'Falha de conexão. Tente novamente.',
  UNKNOWN: 'Erro inesperado. Tente novamente.',
}

export function toApiError(error: unknown, context: string): ApiError {
  if (error instanceof ApiError) return error

  if (error && typeof error === 'object' && 'message' in error) {
    const code = mapCode(error as SupabaseError)
    return new ApiError(`${context}: ${MESSAGES[code]}`, code, error)
  }
  // fetch lança TypeError em falha de rede
  if (error instanceof TypeError) {
    return new ApiError(`${context}: ${MESSAGES.NETWORK}`, 'NETWORK', error)
  }
  return new ApiError(`${context}: ${MESSAGES.UNKNOWN}`, 'UNKNOWN', error)
}

/**
 * Executa uma chamada do Supabase, devolve apenas `data` e lança ApiError em qualquer falha.
 */
export async function unwrap<T>(
  context: string,
  request: PromiseLike<{ data: T | null; error: SupabaseError | null }>,
): Promise<T> {
  try {
    const { data, error } = await request
    if (error) throw error
    if (data === null) throw new ApiError(`${context}: ${MESSAGES.NOT_FOUND}`, 'NOT_FOUND')
    return data
  } catch (err) {
    throw toApiError(err, context)
  }
}
