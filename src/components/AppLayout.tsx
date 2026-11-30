import {
  Link,
  Outlet,
  useNavigate,
  useNavigation,
  useRouteLoaderData,
} from 'react-router-dom'
import { signOut, type Session } from '@/services/auth'

export default function AppLayout() {
  const session = useRouteLoaderData('app') as Session
  const navigate = useNavigate()
  const carregando = useNavigation().state !== 'idle'

  async function handleSignOut() {
    await signOut().catch(() => {})
    navigate('/login', { replace: true })
  }

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="topbar__brand">PL Clientes</Link>
        <div className="topbar__user">
          <span>{session.clienteNome}</span>
          <button type="button" className="btn btn--ghost" onClick={handleSignOut}>Sair</button>
        </div>
      </header>
      {carregando && <div className="loading-bar" role="progressbar" aria-label="Carregando página" />}
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
