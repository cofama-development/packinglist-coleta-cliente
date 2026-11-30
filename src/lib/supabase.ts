import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import type { Database } from '@/types/database.types'

// O app usa só Auth e PostgREST. Montar o client com esses dois pacotes, em vez do
// `@supabase/supabase-js`, deixa Realtime, Storage e Functions fora do bundle.

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não definidas. Copie .env.example para .env.local.',
  )
}

const baseUrl = new URL(url.endsWith('/') ? url : `${url}/`)

const auth = new AuthClient({
  url: new URL('auth/v1', baseUrl).href,
  headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  // mesma chave do supabase-js: quem já estava logado continua logado
  storageKey: `sb-${baseUrl.hostname.split('.')[0]}-auth-token`,
})

/** Envia o token do usuário logado em cada consulta (o RLS depende dele). */
const fetchComSessao: typeof fetch = async (input, init) => {
  const { data } = await auth.getSession()
  const headers = new Headers(init?.headers)
  headers.set('apikey', anonKey)
  headers.set('Authorization', `Bearer ${data.session?.access_token ?? anonKey}`)
  return fetch(input, { ...init, headers })
}

const rest = new PostgrestClient<Database>(new URL('rest/v1', baseUrl).href, {
  fetch: fetchComSessao,
})

export const supabase = Object.assign(rest, { auth })

/** Tipo do `data` devolvido por uma consulta (inclui os embeds). */
export type QueryData<T> = T extends PromiseLike<{ data: infer U }> ? Exclude<U, null> : never
