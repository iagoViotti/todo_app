import { describe, expect, it } from 'vitest'
import { TaskOccurrence } from '@core/entities/TaskOccurrence'
import { LocalDate } from '@core/value-objects/LocalDate'

describe('TaskOccurrence Entity', () => {
  it('inicia pendente e alterna corretamente entre concluida, reaberta e pulada', () => {
    const occurrence = TaskOccurrence.create({
      taskId: 'task-1',
      referenceDate: LocalDate.fromString('2026-12-06')
    })

    expect(occurrence.status).toBe('PENDING')
    expect(occurrence.isCompleted()).toBe(false)

    const doneAt = new Date(2026, 11, 6, 15, 0, 0)
    occurrence.complete(doneAt)
    expect(occurrence.isCompleted()).toBe(true)
    expect(occurrence.completedAt).toEqual(doneAt)

    occurrence.reopen()
    expect(occurrence.status).toBe('PENDING')
    expect(occurrence.completedAt).toBeNull()

    occurrence.skip()
    expect(occurrence.status).toBe('SKIPPED')
  })

  it('controla progresso de subtarefas de forma independente por ocorrencia', () => {
    const day1 = TaskOccurrence.create({
      taskId: 'daily-task',
      referenceDate: LocalDate.fromString('2026-12-06')
    })
    const day2 = TaskOccurrence.create({
      taskId: 'daily-task',
      referenceDate: LocalDate.fromString('2026-12-07')
    })

    const subtaskIds = ['sub-1', 'sub-2', 'sub-3', 'sub-4']

    expect(day1.toggleSubtask('sub-1')).toBe(true)
    expect(day1.toggleSubtask('sub-3')).toBe(true)
    expect(day1.getSubtaskProgress(subtaskIds)).toEqual({
      completed: 2,
      total: 4,
      percentage: 50
    })

    // No dia seguinte, a rotina comeca zerada
    expect(day2.getSubtaskProgress(subtaskIds)).toEqual({
      completed: 0,
      total: 4,
      percentage: 0
    })

    // Desmarcar reduz o progresso corretamente
    expect(day1.toggleSubtask('sub-1')).toBe(false)
    expect(day1.getSubtaskProgress(subtaskIds)).toEqual({
      completed: 1,
      total: 4,
      percentage: 25
    })
  })
})