import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Link, useLoaderData, useRouteLoaderData } from 'react-router-dom'
import { ApiError } from '@/api/errors'
import ProgressBar from '@/components/ProgressBar'
import QrScanner from '@/components/QrScanner'
import { formatDateTime } from '@/lib/format'
import type { Session } from '@/services/auth'
import {
  registrarColeta,
  type PackinglistDetalhe,
  type VolumeComColeta,
} from '@/services/coletas'

type Feedback = { tone: 'ok' | 'warn' | 'error'; message: string }
type Filtro = 'todos' | 'pendentes' | 'coletados'

const REPEAT_WINDOW_MS = 2500

export default function Coleta() {
  const session = useRouteLoaderData('app') as Session
  const { packinglist, volumes: inicial } = useLoaderData() as PackinglistDetalhe

  const [volumes, setVolumes] = useState<VolumeComColeta[]>(inicial)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [destaque, setDestaque] = useState<number | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [manual, setManual] = useState('')

  const busy = useRef(false)
  const last = useRef<{ code: string; at: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const coletados = volumes.filter((v) => v.coleta).length
  const completo = volumes.length > 0 && coletados === volumes.length

  const mostrar = useCallback((f: Feedback) => {
    setFeedback(f)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setFeedback(null), 4000)
    navigator.vibrate?.(f.tone === 'ok' ? 80 : [120, 60, 120])
  }, [])

  const processar = useCallback(
    async (raw: string) => {
      const code = raw.trim()
      if (!code || busy.current) return
      const now = Date.now()
      if (last.current && last.current.code === code && now - last.current.at < REPEAT_WINDOW_MS) return
      last.current = { code, at: now }

      busy.current = true
      try {
        const r = await registrarColeta({
          packinglistId: packinglist.id,
          clienteId: session.clienteId,
          userId: session.userId,
          qrCode: code,
        })
        switch (r.status) {
          case 'coletado':
            setVolumes((prev) => prev.map((v) => (v.id === r.volume.id ? r.volume : v)))
            setDestaque(r.volume.id)
            mostrar({ tone: 'ok', message: `Volume ${r.volume.volume ?? r.volume.qr_code} coletado!` })
            break
          case 'ja_coletado':
            setDestaque(r.volume.id)
            mostrar({
              tone: 'warn',
              message: `Volume ${r.volume.volume ?? r.volume.qr_code} já foi coletado em ${formatDateTime(r.volume.coleta!.coletado_em)}.`,
            })
            break
          case 'outra_packinglist':
            mostrar({
              tone: 'error',
              message: `Este volume pertence à PL #${r.volume.packinglist_id}, não a esta packinglist.`,
            })
            break
          case 'packinglist_finalizada':
            mostrar({ tone: 'error', message: 'Esta packinglist já foi finalizada e não aceita novas coletas.' })
            break
          case 'nao_encontrado':
            mostrar({ tone: 'error', message: `QR code "${code}" não reconhecido.` })
            break
        }
      } catch (err) {
        mostrar({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Erro ao registrar a coleta. Tente novamente.',
        })
      } finally {
        busy.current = false
      }
    },
    [packinglist.id, session.clienteId, session.userId, mostrar],
  )

  function handleManual(e: FormEvent) {
    e.preventDefault()
    void processar(manual)
    setManual('')
  }

  const visiveis = volumes.filter((v) =>
    filtro === 'todos' ? true : filtro === 'coletados' ? v.coleta : !v.coleta,
  )

  return (
    <>
      <Link to="/" className="back">← Packinglists</Link>
      <h1>PL #{packinglist.id}</h1>
      <p className="muted">
        {packinglist.invoice ?? 'Sem invoice'} · {packinglist.local_destino ?? 'Sem destino'}
      </p>

      <div className="card">
        <div className="card__row">
          <strong>{coletados} de {volumes.length} coletados</strong>
          {completo && <span className="badge badge--ok">Completa</span>}
        </div>
        <ProgressBar value={coletados} total={volumes.length} />
      </div>

      {completo || packinglist.finalizado ? (
        <div className={completo ? 'alert alert--ok' : 'alert alert--error'}>
          {completo
            ? 'Todos os volumes desta packinglist foram coletados.'
            : 'Esta packinglist foi finalizada e não aceita novas coletas.'}
        </div>
      ) : (
        <>
          <QrScanner onScan={processar} />
          <form className="manual" onSubmit={handleManual}>
            <input
              type="text"
              placeholder="Ou digite o código (ex.: PL1001-V003)"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              autoCapitalize="characters"
            />
            <button type="submit" className="btn">Coletar</button>
          </form>
        </>
      )}

      {feedback && (
        <div className={`toast toast--${feedback.tone}`} role="status" aria-live="polite">
          {feedback.message}
        </div>
      )}

      <div className="tabs" role="tablist">
        {(['todos', 'pendentes', 'coletados'] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filtro === f}
            className={filtro === f ? 'tab tab--active' : 'tab'}
            onClick={() => setFiltro(f)}
          >
            {f === 'todos' ? `Todos (${volumes.length})` : f === 'pendentes' ? `Pendentes (${volumes.length - coletados})` : `Coletados (${coletados})`}
          </button>
        ))}
      </div>

      <ul className="list">
        {visiveis.map((v) => (
          <li
            key={v.id}
            className={`card volume${v.coleta ? ' volume--ok' : ''}${destaque === v.id ? ' volume--flash' : ''}`}
          >
            <div className="card__row">
              <strong>Volume {v.volume ?? v.seq_volume}</strong>
              <span className={`badge badge--${v.coleta ? 'ok' : 'neutral'}`}>
                {v.coleta ? 'Coletado' : 'Pendente'}
              </span>
            </div>
            <span>{v.produto ?? 'Produto não informado'}</span>
            <span className="muted small">
              {v.qr_code} · Série {v.numero_serie ?? '—'} · {v.quantidade_itens ?? 0} item(ns)
            </span>
            {v.coleta && <span className="muted small">Coletado em {formatDateTime(v.coleta.coletado_em)}</span>}
          </li>
        ))}
        {visiveis.length === 0 && <li className="state">Nenhum volume nesta aba.</li>}
      </ul>
    </>
  )
}
