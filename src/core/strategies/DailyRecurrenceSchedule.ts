import { DomainError } from '../errors/DomainError'
import { LocalDate } from '../value-objects/LocalDate'
import { IScheduleStrategy } from './IScheduleStrategy'

export class DailyRecurrenceSchedule implements IScheduleStrategy {
  readonly type = 'DAILY' as const
  readonly startDate: LocalDate
  readonly endDate: LocalDate | null

  constructor(startDate: LocalDate, endDate: LocalDate | null = null) {
    if (endDate && endDate.isBefore(startDate)) {
      throw new DomainError(
        `Recurrence endDate (${endDate.toString()}) cannot be before startDate (${startDate.toString()}).`
      )
    }

    this.startDate = startDate
    this.endDate = endDate
    Object.freeze(this)
  }

  isActiveOn(date: LocalDate): boolean {
    if (date.isBefore(this.startDate)) return false
    if (this.endDate && date.isAfter(this.endDate)) return false
    return true
  }

  getDatesInRange(start: LocalDate, end: LocalDate): LocalDate[] {
    if (end.isBefore(start)) return []

    const effectiveStart = start.isAfter(this.startDate) ? start : this.startDate
    const effectiveEnd =
      this.endDate && this.endDate.isBefore(end) ? this.endDate : end

    if (effectiveStart.isAfter(effectiveEnd)) return []

    const dates: LocalDate[] = []
    let cursor = effectiveStart

    while (cursor.isOnOrBefore(effectiveEnd)) {
      dates.push(cursor)
      cursor = cursor.addDays(1)
    }

    return dates
  }

  getNextTriggerDate(from: LocalDate): LocalDate | null {
    if (this.endDate && from.isAfter(this.endDate)) {
      return null
    }
    return from.isBefore(this.startDate) ? this.startDate : from
  }

  serializeConfig(): Record<string, unknown> {
    return {
      startDate: this.startDate.toString(),
      endDate: this.endDate ? this.endDate.toString() : null
    }
  }
}