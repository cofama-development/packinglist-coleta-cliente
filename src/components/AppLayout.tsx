import { Outlet, useNavigate, useRouteLoaderData } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { signOut, type Session } from '@/services/auth'

export default function AppLayout() {
  const session = useRouteLoaderData('app') as Session
  const navigate = useNavigate()

  function handleSignOut() {
    signOut()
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
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
