import { QRCodeSVG } from 'qrcode.react'
import { Link, useLoaderData } from 'react-router-dom'
import type { PackinglistDetalhe } from '@/services/coletas'

/** Tela de apoio (somente mocks): gera os QR codes dos volumes para escanear com o celular. */
export default function QrCodes() {
  const detalhes = useLoaderData() as PackinglistDetalhe[]

  return (
    <>
      <Link to="/" className="back">← Packinglists</Link>
      <h1>QR codes de teste</h1>
      <p className="muted">Abra esta tela no computador e escaneie com o celular na tela de coleta.</p>

      {detalhes.map(({ packinglist, volumes }) => (
        <section key={packinglist.id}>
          <h2>PL #{packinglist.id}</h2>
          <div className="qr-grid">
            {volumes.map((v) => (
              <figure key={v.id} className="card qr">
                <QRCodeSVG value={v.qr_code} size={140} marginSize={2} />
                <figcaption>
                  <strong>{v.qr_code}</strong>
                  <span className="muted small">Volume {v.volume}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
