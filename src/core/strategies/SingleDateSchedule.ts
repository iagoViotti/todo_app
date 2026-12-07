import { LocalDate } from '../value-objects/LocalDate'
import { IScheduleStrategy } from './IScheduleStrategy'

export class SingleDateSchedule implements IScheduleStrategy {
  readonly type = 'SINGLE_DATE' as const
  readonly dueDate: LocalDate

  constructor(dueDate: LocalDate) {
    this.dueDate = dueDate
    Object.freeze(this)
  }

  isActiveOn(date: LocalDate): boolean {
    return this.dueDate.equals(date)
  }

  getDatesInRange(start: LocalDate, end: LocalDate): LocalDate[] {
    if (end.isBefore(start)) return []
    if (this.dueDate.isOnOrAfter(start) && this.dueDate.isOnOrBefore(end)) {
      return [this.dueDate]
    }
    return []
  }

  getNextTriggerDate(from: LocalDate): LocalDate | null {
    return this.dueDate.isOnOrAfter(from) ? this.dueDate : null
  }

  serializeConfig(): Record<string, unknown> {
    return { dueDate: this.dueDate.toString() }
  }
}