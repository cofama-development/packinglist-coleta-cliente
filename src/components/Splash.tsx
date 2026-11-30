/** Mesmo markup do carregamento estático do index.html, mantido enquanto os dados chegam. */
export default function Splash() {
  return (
    <div className="splash" role="status">
      <img src="/icon.svg" alt="" width={64} height={64} />
      <p>Carregando…</p>
    </div>
  )
}
