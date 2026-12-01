import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { ApiError } from '@/api/errors'
import { getSession, temLoginSalvo, type Session } from '@/services/auth'
import { getPackinglistDetalhe, listPackinglists } from '@/services/coletas'

async function requireSession(): Promise<Session> {
  const session = await getSession()
  if (!session) throw redirect('/login')
  return session
}

/** Busca os dados da tela em paralelo com o perfil, em vez de esperar um para pedir o outro. */
async function comSessao<T>(carregar: () => Promise<T>): Promise<[Session, T]> {
  if (!(await temLoginSalvo())) throw redirect('/login')
  const dados = carregar()
  // se a sessão for recusada, o redirect prevalece sobre um eventual erro dos dados
  dados.catch(() => {})
  return [await requireSession(), await dados]
}

export const appLoader = () => requireSession()

export const loginLoader = async () => ((await getSession()) ? redirect('/') : null)

// O RLS já limita as consultas ao cliente do usuário; o filtro por cliente é só refinamento (admin).
// Administrador sem cliente vinculado vê todas.
const doCliente = (session: Session, clienteId: number) =>
  session.clienteId === null || session.clienteId === clienteId

export const homeLoader = async () => {
  const [session, packinglists] = await comSessao(listPackinglists)
  return packinglists.filter((p) => doCliente(session, p.cliente_id))
}

export const coletaLoader = async ({ params }: LoaderFunctionArgs) => {
  const naoEncontrada = () => new ApiError('Packinglist não encontrada.', 'NOT_FOUND')
  const id = Number(params.id)
  if (!Number.isInteger(id)) {
    await requireSession()
    throw naoEncontrada()
  }
  const [session, detalhe] = await comSessao(() => getPackinglistDetalhe(id))
  if (!doCliente(session, detalhe.packinglist.cliente_id)) throw naoEncontrada()
  return detalhe
}

export const qrCodesLoader = async () => {
  const lista = await homeLoader()
  return Promise.all(lista.map((p) => getPackinglistDetalhe(p.id)))
}
