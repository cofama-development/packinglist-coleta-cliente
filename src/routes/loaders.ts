import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { ApiError } from '@/api/errors'
import { getSession, type Session } from '@/services/auth'
import { getPackinglistDetalhe, listPackinglistsDoCliente } from '@/services/coletas'

function requireSession(): Session {
  const session = getSession()
  if (!session) throw redirect('/login')
  return session
}

export const appLoader = () => requireSession()

export const loginLoader = () => (getSession() ? redirect('/') : null)

export const homeLoader = () => listPackinglistsDoCliente(requireSession().clienteId)

export const coletaLoader = ({ params }: LoaderFunctionArgs) => {
  const session = requireSession()
  const id = Number(params.id)
  if (!Number.isInteger(id)) throw new ApiError('Packinglist não encontrada.', 'NOT_FOUND')
  return getPackinglistDetalhe(id, session.clienteId)
}

export const qrCodesLoader = async () => {
  const session = requireSession()
  const lista = await listPackinglistsDoCliente(session.clienteId)
  return Promise.all(lista.map((p) => getPackinglistDetalhe(p.id, session.clienteId)))
}
