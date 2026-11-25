import { Link, useLoaderData } from 'react-router-dom'
import ProgressBar from '@/components/ProgressBar'
import { formatDate } from '@/lib/format'
import { USING_MOCKS } from '@/services/config'
import { resetColetasMock, type PackinglistResumo } from '@/services/coletas'

function situacao(p: PackinglistResumo) {
  if (p.total > 0 && p.coletados === p.total) return { label: 'Completa', tone: 'ok' }
  if (p.coletados === 0) return { label: 'Não iniciada', tone: 'neutral' }
  return { label: 'Em andamento', tone: 'warn' }
}

export default function Home() {
  const packinglists = useLoaderData() as PackinglistResumo[]

  return (
    <>
      <h1>Minhas packinglists</h1>
      <p className="muted">Toque em uma packinglist para coletar os volumes.</p>

      {packinglists.length === 0 ? (
        <div className="state">Nenhuma packinglist disponível no momento.</div>
      ) : (
        <ul className="list">
          {packinglists.map((p) => {
            const s = situacao(p)
            return (
              <li key={p.id}>
                <Link to={`/packinglists/${p.id}`} className="card card--link">
                  <div className="card__row">
                    <strong>PL #{p.id}</strong>
                    <span className={`badge badge--${s.tone}`}>{s.label}</span>
                  </div>
                  <dl className="meta">
                    <div><dt>Invoice</dt><dd>{p.invoice ?? '—'}</dd></div>
                    <div><dt>Destino</dt><dd>{p.local_destino ?? '—'}</dd></div>
                    <div><dt>Transporte</dt><dd>{p.meio_transporte ?? '—'}</dd></div>
                    <div><dt>Criada em</dt><dd>{formatDate(p.dt_criacao)}</dd></div>
                  </dl>
                  <ProgressBar value={p.coletados} total={p.total} />
                  <span className="muted small">{p.coletados} de {p.total} volumes coletados</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {USING_MOCKS && (
        <div className="dev">
          <Link to="/dev/qrcodes">QR codes de teste</Link>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              resetColetasMock()
              window.location.reload()
            }}
          >
            Resetar coletas
          </button>
        </div>
      )}
    </>
  )
}
