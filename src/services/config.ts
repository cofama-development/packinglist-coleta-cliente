/** Enquanto true, os serviços usam os dados de /mocks em vez do Supabase. */
export const USING_MOCKS = true

export const delay = (ms = 350) => new Promise<void>((resolve) => setTimeout(resolve, ms))
