import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '@/api/errors'
import { alterarSenha } from '@/services/auth'

const MIN_SENHA = 8

/** Modal obrigatório (sem fechar) exibido no primeiro acesso para trocar a senha padrão. */
export default function TrocarSenhaModal({
  onDone,
  onSignOut,
}: {
  onDone: () => void
  onSignOut: () => void
}) {
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => inputRef.current?.focus(), [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (senha.length < MIN_SENHA) {
      setError(`A senha deve ter pelo menos ${MIN_SENHA} caracteres.`)
      return
    }
    if (senha !== confirmacao) {
      setError('As senhas não conferem.')
      return
    }
    setError('')
    setLoading(true)
    try {
      await alterarSenha(senha)
      onDone()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível alterar a senha.')
      setLoading(false)
    }
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="trocar-senha-titulo">
      <form className="card modal__box" onSubmit={handleSubmit}>
        <h2 id="trocar-senha-titulo">Defina uma nova senha</h2>
        <p className="muted">
          Este é seu primeiro acesso. Por segurança, troque a senha padrão por uma senha só sua.
        </p>

        <label>
          Nova senha
          <input
            ref={inputRef}
            type="password"
            autoComplete="new-password"
            minLength={MIN_SENHA}
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </label>
        <label>
          Confirmar nova senha
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
          />
        </label>

        {error && <p className="alert alert--error" role="alert">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
          {loading ? 'Salvando…' : 'Salvar nova senha'}
        </button>
        <button type="button" className="btn btn--ghost btn--block" onClick={onSignOut} disabled={loading}>
          Sair
        </button>
      </form>
    </div>
  )
}
