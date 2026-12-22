import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatFriendlyDate(isoDate: string): string {
  const formatted = format(parseLocalIsoDate(isoDate), "EEEE, d 'de' MMMM", { locale: ptBR })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function formatShortDate(isoDate: string): string {
  return format(parseLocalIsoDate(isoDate), 'dd/MM/yyyy')
}

export function formatDuration(minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) return null
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins}m`
  if (mins === 0) return `${hours}h`
  return `${hours}h ${mins}m`
}

export function formatReminderOffset(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'Na hora'
  if (offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440
    return days === 1 ? '1 dia antes' : `${days} dias antes`
  }
  if (offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60
    return hours === 1 ? '1h antes' : `${hours}h antes`
  }
  return `${offsetMinutes} min antes`
}

export function calculateTimeWindowMinutes(startTime: string, endTime: string): number | null {
  const regex = /^([01]\d|2[0-3]):([0-5]\d)$/
  const startMatch = regex.exec(startTime)
  const endMatch = regex.exec(endTime)
  if (!startMatch || !endMatch) return null

  const startMin = Number(startMatch[1]) * 60 + Number(startMatch[2])
  const endMin = Number(endMatch[1]) * 60 + Number(endMatch[2])
  return endMin > startMin ? endMin - startMin : null
}