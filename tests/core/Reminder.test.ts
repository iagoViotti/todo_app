import { describe, expect, it } from 'vitest'
import { Reminder } from '@core/entities/Reminder'
import { DomainError } from '@core/errors/DomainError'
import { LocalDate } from '@core/value-objects/LocalDate'

describe('Reminder Entity', () => {
  it('rejeita offset negativo ou nao inteiro', () => {
    expect(() => Reminder.create({ taskId: 'task-1', offsetMinutes: -10 })).toThrow(DomainError)
    expect(() => Reminder.create({ taskId: 'task-1', offsetMinutes: 5.5 })).toThrow(DomainError)
  })

  it('calcula horario de disparo baseado na janela fixa', () => {
    const reminder = Reminder.create({ taskId: 'task-1', offsetMinutes: 30 })
    const trigger = reminder.calculateTriggerDateTime(LocalDate.fromString('2026-12-15'), '14:00')

    expect(trigger.getFullYear()).toBe(2026)
    expect(trigger.getMonth()).toBe(11) // Dezembro (0-indexed)
    expect(trigger.getDate()).toBe(15)
    expect(trigger.getHours()).toBe(13)
    expect(trigger.getMinutes()).toBe(30)
  })

  it('usa 09:00 como padrao quando a tarefa nao possui horario fixo', () => {
    const reminder = Reminder.create({ taskId: 'task-1', offsetMinutes: 1440 }) // 1 dia antes
    const trigger = reminder.calculateTriggerDateTime(LocalDate.fromString('2026-12-15'), null)

    expect(trigger.getDate()).toBe(14)
    expect(trigger.getHours()).toBe(9)
    expect(trigger.getMinutes()).toBe(0)
  })

  it('dispara apenas uma vez por ciclo de agendamento', () => {
    const reminder = Reminder.create({ taskId: 'task-1', offsetMinutes: 15 })
    const day15 = LocalDate.fromString('2026-12-15')
    const day16 = LocalDate.fromString('2026-12-16')

    const beforeTrigger = new Date(2026, 11, 15, 9, 44, 0)
    const atTrigger = new Date(2026, 11, 15, 9, 45, 0)
    const afterTrigger = new Date(2026, 11, 15, 9, 50, 0)
    const nextDayTrigger = new Date(2026, 11, 16, 9, 45, 0)

    expect(reminder.shouldNotify(beforeTrigger, day15, '10:00')).toBe(false)
    expect(reminder.shouldNotify(atTrigger, day15, '10:00')).toBe(true)

    reminder.markAsNotified(atTrigger)

    expect(reminder.shouldNotify(afterTrigger, day15, '10:00')).toBe(false)
    expect(reminder.shouldNotify(nextDayTrigger, day16, '10:00')).toBe(true)
  })
})