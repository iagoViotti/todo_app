import { DomainError } from '../errors/DomainError'

export type TimeAllocationMode = 'NONE' | 'FLEXIBLE_DURATION' | 'FIXED_WINDOW'

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/

function parseTimeToMinutes(time: string): number {
  const match = TIME_24H_REGEX.exec(time)
  if (!match) {
    throw new DomainError(`Invalid time format: "${time}". Expected HH:mm (24h).`)
  }
  return Number(match[1]) * 60 + Number(match[2])
}

export class TimeAllocation {
  readonly mode: TimeAllocationMode
  readonly estimatedMinutes: number | null
  readonly startTime: string | null
  readonly endTime: string | null

  private constructor(
    mode: TimeAllocationMode,
    estimatedMinutes: number | null,
    startTime: string | null,
    endTime: string | null
  ) {
    this.mode = mode
    this.estimatedMinutes = estimatedMinutes
    this.startTime = startTime
    this.endTime = endTime
    Object.freeze(this)
  }

  static none(): TimeAllocation {
    return new TimeAllocation('NONE', null, null, null)
  }

  static flexibleDuration(minutes: number): TimeAllocation {
    if (!Number.isInteger(minutes) || minutes <= 0) {
      throw new DomainError('Flexible duration must be a positive integer in minutes.')
    }
    return new TimeAllocation('FLEXIBLE_DURATION', minutes, null, null)
  }

  static fixedWindow(startTime: string, endTime: string): TimeAllocation {
    const startMin = parseTimeToMinutes(startTime)
    const endMin = parseTimeToMinutes(endTime)

    if (endMin <= startMin) {
      throw new DomainError(
        `End time (${endTime}) must be after start time (${startTime}).`
      )
    }

    return new TimeAllocation('FIXED_WINDOW', null, startTime, endTime)
  }

  isFixedWindow(): boolean {
    return this.mode === 'FIXED_WINDOW'
  }

  getDurationMinutes(): number | null {
    if (this.mode === 'FLEXIBLE_DURATION') {
      return this.estimatedMinutes
    }
    if (this.mode === 'FIXED_WINDOW' && this.startTime && this.endTime) {
      return parseTimeToMinutes(this.endTime) - parseTimeToMinutes(this.startTime)
    }
    return null
  }

  overlapsWith(other: TimeAllocation): boolean {
    if (!this.isFixedWindow() || !other.isFixedWindow()) {
      return false
    }
    if (!this.startTime || !this.endTime || !other.startTime || !other.endTime) {
      return false
    }

    const thisStart = parseTimeToMinutes(this.startTime)
    const thisEnd = parseTimeToMinutes(this.endTime)
    const otherStart = parseTimeToMinutes(other.startTime)
    const otherEnd = parseTimeToMinutes(other.endTime)

    return thisStart < otherEnd && otherStart < thisEnd
  }
}