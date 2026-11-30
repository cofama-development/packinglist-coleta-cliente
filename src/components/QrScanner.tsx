import { useEffect, useRef, useState } from 'react'
import Scanner from 'qr-scanner'

interface Props {
  onScan: (text: string) => void
}

/** O qr-scanner reporta toda falha como "Camera not found": consulta o navegador para saber o motivo. */
async function cameraErrorMessage(): Promise<string> {
  if (!window.isSecureContext) {
    return 'A câmera só funciona em HTTPS (ou localhost).'
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true })
    stream.getTracks().forEach((track) => track.stop())
  } catch (err) {
    const name = err instanceof DOMException ? err.name : ''
    if (name === 'NotAllowedError') {
      return 'Permissão da câmera negada. Libere o acesso à câmera nas configurações do navegador.'
    }
    if (name === 'NotFoundError') return 'Nenhuma câmera encontrada neste dispositivo.'
  }
  return 'Não foi possível iniciar a câmera.'
}

export default function QrScanner({ onScan }: Props) {
  const [status, setStatus] = useState<'starting' | 'running' | 'error'>('starting')
  const [error, setError] = useState('')
  const viewRef = useRef<HTMLDivElement>(null)
  const onScanRef = useRef(onScan)

  useEffect(() => {
    onScanRef.current = onScan
  })

  useEffect(() => {
    // Cada montagem tem seus próprios elementos, então uma não interfere na outra (StrictMode)
    const box = document.createElement('div')
    const video = document.createElement('video')
    box.append(video)
    viewRef.current!.append(box)

    let desmontado = false
    // usa o BarcodeDetector nativo quando existe; senão decodifica em um Web Worker
    const scanner = new Scanner(video, ({ data }) => onScanRef.current(data), {
      preferredCamera: 'environment',
      maxScansPerSecond: 10,
      highlightScanRegion: true,
      returnDetailedScanResult: true,
    })
    scanner
      .start()
      .then(() => {
        if (!desmontado) setStatus('running')
      })
      .catch(async () => {
        if (desmontado) return
        const message = await cameraErrorMessage()
        if (desmontado) return
        setError(message)
        setStatus('error')
      })

    return () => {
      desmontado = true
      scanner.destroy()
      box.remove()
    }
  }, [])

  return (
    <div className="scanner">
      <div ref={viewRef} className="scanner__view" />
      {status === 'starting' && <p className="scanner__msg">Iniciando câmera…</p>}
      {status === 'error' && <p className="scanner__msg scanner__msg--error">{error}</p>}
    </div>
  )
}
