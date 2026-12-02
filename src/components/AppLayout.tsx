import { useEffect, useRef, useState } from 'react'
import {
  Link,
  Outlet,
  useNavigate,
  useNavigation,
  useRevalidator,
  useRouteLoaderData,
} from 'react-router-dom'
import logo from '@/assets/logo.webp'
import TrocarSenhaModal from '@/components/TrocarSenhaModal'
import { signOut, type Session } from '@/services/auth'

function iniciais(nome: string | null | undefined) {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}

function UserMenu({ nome, onSignOut }: { nome: string | null | undefined; onSignOut: () => void }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])

  return (
    <div className="usermenu" ref={ref}>
      <button
        type="button"
        className="avatar"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label="Menu do usuário"
        onClick={() => setAberto((v) => !v)}
      >
        {iniciais(nome)}
      </button>
      {aberto && (
        <div className="usermenu__dropdown" role="menu">
          <div className="usermenu__name">{nome ?? 'Usuário'}</div>
          <button type="button" role="menuitem" className="usermenu__item" onClick={onSignOut}>
            Sair
          </button>
        </div>
      )}
    </div>
  )
}

export default function AppLayout() {
  const session = useRouteLoaderData('app') as Session
  const navigate = useNavigate()
  const carregando = useNavigation().state !== 'idle'
  const { revalidate } = useRevalidator()

  async function handleSignOut() {
    await signOut().catch(() => {})
    navigate('/login', { replace: true })
  }

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="topbar__brand">
          <img src={logo} alt="" className="topbar__logo" width={36} height={36} />
          PL Clientes
        </Link>
        <UserMenu nome={session.clienteNome} onSignOut={handleSignOut} />
      </header>
      {carregando && <div className="loading-bar" role="progressbar" aria-label="Carregando página" />}
      <main className="content">
        <Outlet />
      </main>
      {session.precisaTrocarSenha && (
        <TrocarSenhaModal onDone={revalidate} onSignOut={handleSignOut} />
      )}
    </div>
  )
}
