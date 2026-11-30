import { memo } from 'react'
import { formatDateTime } from '@/lib/format'
import type { VolumeComColeta } from '@/services/coletas'

interface Props {
  volume: VolumeComColeta
  destaque: boolean
}

/** Memoizado: uma coleta re-renderiza só o item alterado. */
export default memo(function VolumeItem({ volume: v, destaque }: Props) {
  return (
    <li className={`card volume${v.coleta ? ' volume--ok' : ''}${destaque ? ' volume--flash' : ''}`}>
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
  )
})
