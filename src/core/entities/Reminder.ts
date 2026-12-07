import { DomainError } from '../errors/DomainError'
import { LocalDate } from '../value-objects/LocalDate'

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/
const DEFAULT_REMINDER_TIME = '09:00'

export interface CreateReminderProps {
  taskId: string
  offsetMinutes: number
}

export interface ReconstituteReminderProps {
  id: string
  taskId: string
  offsetMinutes: number
  lastNotifiedAt: Date | null
  createdAt: Date
}

export class Reminder {
  readonly id: string
  readonly taskId: string
  readonly offsetMinutes: number
  private _lastNotifiedAt: Date | null
  readonly createdAt: Date

  private constructor(props: ReconstituteReminderProps) {
    this.id = props.id
    this.taskId = props.taskId
    this.offsetMinutes = props.offsetMinutes
    this._lastNotifiedAt = props.lastNotifiedAt
    this.createdAt = props.createdAt
  }

  static create(props: CreateReminderProps): Reminder {
    Reminder.validateOffset(props.offsetMinutes)
    return new Reminder({
      id: globalThis.crypto.randomUUID(),
      taskId: props.taskId,
      offsetMinutes: props.offsetMinutes,
      lastNotifiedAt: null,
      createdAt: new Date()
    })
  }

  static reconstitute(props: ReconstituteReminderProps): Reminder {
    Reminder.validateOffset(props.offsetMinutes)
    return new Reminder(props)
  }

  private static validateOffset(offsetMinutes: number): void {
    if (!Number.isInteger(offsetMinutes) || offsetMinutes < 0) {
      throw new DomainError('Reminder offsetMinutes must be a non-negative integer.')
    }
  }

  get lastNotifiedAt(): Date | null {
    return this._lastNotifiedAt
  }

  calculateTriggerDateTime(
    targetDate: LocalDate,
    startTime: string | null,
    defaultTime: string = DEFAULT_REMINDER_TIME
  ): Date {
    const effectiveTime = startTime ?? defaultTime
    const timeMatch = TIME_24H_REGEX.exec(effectiveTime)
    if (!timeMatch) {
      throw new DomainError(`Invalid reference time "${effectiveTime}". Expected HH:mm.`)
    }

    const [year, month, day] = targetDate.toString().split('-').map(Number)
    const hours = Number(timeMatch[1])
    const minutes = Number(timeMatch[2])

    const targetDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0)
    return new Date(targetDateTime.getTime() - this.offsetMinutes * 60_000)
  }

  shouldNotify(
    now: Date,
    targetDate: LocalDate,
    startTime: string | null,
    defaultTime: string = DEFAULT_REMINDER_TIME
  ): boolean {
    const triggerAt = this.calculateTriggerDateTime(targetDate, startTime, defaultTime)

    if (now.getTime() < triggerAt.getTime()) {
      return false
    }

    if (this._lastNotifiedAt && this._lastNotifiedAt.getTime() >= triggerAt.getTime()) {
      return false
    }

    return true
  }

  markAsNotified(at: Date = new Date()): void {
    this._lastNotifiedAt = at
  }
}