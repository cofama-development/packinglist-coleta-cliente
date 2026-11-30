// Formatadores criados uma única vez: `toLocale*String` monta um novo a cada chamada (custoso em listas)
const date = new Intl.DateTimeFormat('pt-BR')
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function formatDate(value: string | null): string {
  if (!value) return '—'
  // datas "YYYY-MM-DD" são tratadas sem fuso para não voltar um dia
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : date.format(parsed)
}

export function formatDateTime(value: string): string {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : dateTime.format(parsed)
}
