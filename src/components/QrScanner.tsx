import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

interface Props {
  onScan: (text: string) => void
}

// Garante que o stop() de uma montagem termine antes do start() da próxima (StrictMode/remontagens)
let teardown: Promise<void> = Promise.resolve()

function cameraErrorMessage(err: unknown): string {
  const text = String(err)
  if (/NotAllowed|Permission/i.test(text)) {
    return 'Permissão da câmera negada. Libere o acesso à câmera nas configurações do navegador.'
  }
  if (/NotFound|no camera|Requested device not found/i.test(text)) {
    return 'Nenhuma câmera encontrada neste dispositivo.'
  }
  if (!window.isSecureContext) {
    return 'A câmera só funciona em HTTPS (ou localhost).'
  }
  return 'Não foi possível iniciar a câmera.'
}

export default function QrScanner({ onScan }: Props) {
  const [status, setStatus] = useState<'starting' | 'running' | 'error'>('starting')
  const [error, setError] = useState('')
  const onScanRef = useRef(onScan)

  useEffect(() => {
    onScanRef.current = onScan
  })

  useEffect(() => {
    const scanner = new Html5Qrcode('qr-reader', { verbose: false })
    const started = teardown
      .then(() =>
        scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: (w, h) => ({ width: Math.min(w, h) * 0.7, height: Math.min(w, h) * 0.7 }) },
          (text) => onScanRef.current(text),
          () => {},
        ),
      )
      .then(() => setStatus('running'))
      .catch((err) => {
        setError(cameraErrorMessage(err))
        setStatus('error')
        throw err
      })

    return () => {
      teardown = started
        .then(() => scanner.stop())
        .then(() => scanner.clear())
        .catch(() => {})
    }
  }, [])

  return (
    <div className="scanner">
      <div id="qr-reader" className="scanner__view" />
      {status === 'starting' && <p className="scanner__msg">Iniciando câmera…</p>}
      {status === 'error' && <p className="scanner__msg scanner__msg--error">{error}</p>}
    </div>
  )
}
