import { DomainError } from '../errors/DomainError'
import { LocalDate } from '../value-objects/LocalDate'
import { DailyRecurrenceSchedule } from './DailyRecurrenceSchedule'
import { IScheduleStrategy, ScheduleType } from './IScheduleStrategy'
import { SingleDateSchedule } from './SingleDateSchedule'

export class ScheduleStrategyFactory {
  static create(type: ScheduleType, config: Record<string, unknown>): IScheduleStrategy {
    switch (type) {
      case 'SINGLE_DATE': {
        if (typeof config.dueDate !== 'string') {
          throw new DomainError('SINGLE_DATE strategy requires a string dueDate.')
        }
        return new SingleDateSchedule(LocalDate.fromString(config.dueDate))
      }

      case 'DAILY': {
        if (typeof config.startDate !== 'string') {
          throw new DomainError('DAILY strategy requires a string startDate.')
        }
        const startDate = LocalDate.fromString(config.startDate)
        const endDate =
          typeof config.endDate === 'string' ? LocalDate.fromString(config.endDate) : null
        return new DailyRecurrenceSchedule(startDate, endDate)
      }

      default:
        throw new DomainError(`Unsupported schedule type: "${String(type)}".`)
    }
  }
}