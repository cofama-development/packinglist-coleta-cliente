import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { ApiError } from '@/api/errors'
import { getSession, type Session } from '@/services/auth'
import { getPackinglistDetalhe, listPackinglistsDoCliente } from '@/services/coletas'

async function requireSession(): Promise<Session> {
  const session = await getSession()
  if (!session) throw redirect('/login')
  return session
}

export const appLoader = () => requireSession()

export const loginLoader = async () => ((await getSession()) ? redirect('/') : null)

export const homeLoader = async () => listPackinglistsDoCliente((await requireSession()).clienteId)

export const coletaLoader = async ({ params }: LoaderFunctionArgs) => {
  const session = await requireSession()
  const id = Number(params.id)
  if (!Number.isInteger(id)) throw new ApiError('Packinglist não encontrada.', 'NOT_FOUND')
  return getPackinglistDetalhe(id, session.clienteId)
}

export const qrCodesLoader = async () => {
  const session = await requireSession()
  const lista = await listPackinglistsDoCliente(session.clienteId)
  return Promise.all(lista.map((p) => getPackinglistDetalhe(p.id, session.clienteId)))
}
