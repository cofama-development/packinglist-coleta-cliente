import { useState, type FormEvent } from 'react'

/** Digitação do código. O estado fica aqui para cada tecla não re-renderizar a lista de volumes. */
export default function ManualForm({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [codigo, setCodigo] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onSubmit(codigo)
    setCodigo('')
  }

  return (
    <form className="manual" onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Ou digite o código (ex.: PL1001-V003)"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        autoCapitalize="characters"
      />
      <button type="submit" className="btn">Coletar</button>
    </form>
  )
}
