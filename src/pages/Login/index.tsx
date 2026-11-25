import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '@/api/errors'
import { signIn } from '@/services/auth'
import { USING_MOCKS } from '@/services/config'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email, senha)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login">
      <form className="card login__form" onSubmit={handleSubmit}>
        <img src="/icon.svg" alt="" width={64} height={64} />
        <h1>PL Clientes</h1>
        <p className="muted">Acesse para acompanhar e coletar suas packinglists.</p>

        <label>
          E-mail
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </label>

        {error && <p className="alert alert--error" role="alert">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>

        {USING_MOCKS && (
          <div className="hint">
            <strong>Modo demonstração</strong>
            <span>alfa@cliente.com / 123456</span>
            <span>beta@cliente.com / 123456</span>
            <span>inativo@cliente.com / 123456 (bloqueado)</span>
          </div>
        )}
      </form>
    </div>
  )
}
