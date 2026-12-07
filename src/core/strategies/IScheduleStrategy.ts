import { LocalDate } from '../value-objects/LocalDate'

export type ScheduleType = 'SINGLE_DATE' | 'DAILY'

export interface IScheduleStrategy {
  readonly type: ScheduleType
  isActiveOn(date: LocalDate): boolean
  getDatesInRange(start: LocalDate, end: LocalDate): LocalDate[]
  getNextTriggerDate(from: LocalDate): LocalDate | null
  serializeConfig(): Record<string, unknown>
}