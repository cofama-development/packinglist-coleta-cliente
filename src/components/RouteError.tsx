import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { ApiError } from '@/api/errors'

export default function RouteError() {
  const error = useRouteError()
  const message =
    error instanceof ApiError
      ? error.message
      : isRouteErrorResponse(error)
        ? `${error.status} - ${error.statusText}`
        : 'Ocorreu um erro inesperado.'

  return (
    <div className="state">
      <h1>Ops!</h1>
      <p>{message}</p>
      <Link to="/" className="btn">Voltar para o início</Link>
    </div>
  )
}
