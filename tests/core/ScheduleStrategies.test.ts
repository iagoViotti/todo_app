import { describe, expect, it } from 'vitest'
import { DomainError } from '@core/errors/DomainError'
import { DailyRecurrenceSchedule } from '@core/strategies/DailyRecurrenceSchedule'
import { ScheduleStrategyFactory } from '@core/strategies/ScheduleStrategyFactory'
import { SingleDateSchedule } from '@core/strategies/SingleDateSchedule'
import { LocalDate } from '@core/value-objects/LocalDate'

describe('Schedule Strategies', () => {
  it('SingleDateSchedule ativa apenas na data exata', () => {
    const due = LocalDate.fromString('2026-12-15')
    const schedule = new SingleDateSchedule(due)

    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-15'))).toBe(true)
    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-16'))).toBe(false)
    expect(
      schedule
        .getDatesInRange(LocalDate.fromString('2026-12-01'), LocalDate.fromString('2026-12-31'))
        .map((d) => d.toString())
    ).toEqual(['2026-12-15'])
  })

  it('DailyRecurrenceSchedule sem data final funciona continuamente a partir de startDate', () => {
    const schedule = new DailyRecurrenceSchedule(LocalDate.fromString('2026-12-05'), null)

    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-04'))).toBe(false)
    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-05'))).toBe(true)
    expect(schedule.isActiveOn(LocalDate.fromString('2027-06-01'))).toBe(true)
    expect(
      schedule
        .getDatesInRange(LocalDate.fromString('2026-12-03'), LocalDate.fromString('2026-12-07'))
        .map((d) => d.toString())
    ).toEqual(['2026-12-05', '2026-12-06', '2026-12-07'])
  })

  it('DailyRecurrenceSchedule com endDate respeita o limite e retorna null apos vencer', () => {
    const schedule = new DailyRecurrenceSchedule(
      LocalDate.fromString('2026-12-05'),
      LocalDate.fromString('2026-12-07')
    )

    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-07'))).toBe(true)
    expect(schedule.isActiveOn(LocalDate.fromString('2026-12-08'))).toBe(false)
    expect(schedule.getNextTriggerDate(LocalDate.fromString('2026-12-08'))).toBeNull()
  })

  it('DailyRecurrenceSchedule rejeita endDate anterior a startDate', () => {
    expect(
      () =>
        new DailyRecurrenceSchedule(
          LocalDate.fromString('2026-12-10'),
          LocalDate.fromString('2026-12-09')
        )
    ).toThrow(DomainError)
  })

  it('ScheduleStrategyFactory reconstroi estrategias serializadas', () => {
    const daily = ScheduleStrategyFactory.create('DAILY', {
      startDate: '2026-12-05',
      endDate: '2026-12-20'
    })
    const single = ScheduleStrategyFactory.create('SINGLE_DATE', {
      dueDate: '2026-12-25'
    })

    expect(daily.type).toBe('DAILY')
    expect(daily.serializeConfig()).toEqual({ startDate: '2026-12-05', endDate: '2026-12-20' })
    expect(single.type).toBe('SINGLE_DATE')
    expect(single.serializeConfig()).toEqual({ dueDate: '2026-12-25' })
  })
})