import { DomainError } from '../errors/DomainError'

const LOCAL_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/

export class LocalDate {
  private readonly iso: string
  private readonly year: number
  private readonly month: number
  private readonly day: number

  private constructor(iso: string, year: number, month: number, day: number) {
    this.iso = iso
    this.year = year
    this.month = month
    this.day = day
    Object.freeze(this)
  }

  static fromString(value: string): LocalDate {
    const match = LOCAL_DATE_REGEX.exec(value)
    if (!match) {
      throw new DomainError(`Invalid LocalDate format: "${value}". Expected YYYY-MM-DD.`)
    }

    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])

    const utcDate = new Date(Date.UTC(year, month - 1, day))
    const isValidCalendarDate =
      utcDate.getUTCFullYear() === year &&
      utcDate.getUTCMonth() === month - 1 &&
      utcDate.getUTCDate() === day

    if (!isValidCalendarDate) {
      throw new DomainError(`Invalid calendar date: "${value}".`)
    }

    return new LocalDate(value, year, month, day)
  }

  static today(): LocalDate {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const day = now.getDate()
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return new LocalDate(iso, year, month, day)
  }

  toString(): string {
    return this.iso
  }

  equals(other: LocalDate): boolean {
    return this.iso === other.iso
  }

  isBefore(other: LocalDate): boolean {
    return this.iso < other.iso
  }

  isAfter(other: LocalDate): boolean {
    return this.iso > other.iso
  }

  isOnOrBefore(other: LocalDate): boolean {
    return this.iso <= other.iso
  }

  isOnOrAfter(other: LocalDate): boolean {
    return this.iso >= other.iso
  }

  addDays(days: number): LocalDate {
    if (!Number.isInteger(days)) {
      throw new DomainError('Days offset must be an integer.')
    }

    const utcDate = new Date(Date.UTC(this.year, this.month - 1, this.day + days))
    const y = utcDate.getUTCFullYear()
    const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0')
    const d = String(utcDate.getUTCDate()).padStart(2, '0')
    return new LocalDate(`${y}-${m}-${d}`, y, utcDate.getUTCMonth() + 1, utcDate.getUTCDate())
  }
}