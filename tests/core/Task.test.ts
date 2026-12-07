import { describe, expect, it } from 'vitest'
import { Task } from '@core/entities/Task'
import { DomainError } from '@core/errors/DomainError'
import { DailyRecurrenceSchedule } from '@core/strategies/DailyRecurrenceSchedule'
import { SingleDateSchedule } from '@core/strategies/SingleDateSchedule'
import { LocalDate } from '@core/value-objects/LocalDate'
import { TimeAllocation } from '@core/value-objects/TimeAllocation'

describe('Task Entity', () => {
  it('cria tarefa com subtarefas, lembretes e janela de horario', () => {
    const task = Task.create({
      categoryId: 'cat-work',
      title: 'Revisar arquitetura do projeto',
      description: 'Validar contratos do core',
      timeAllocation: TimeAllocation.fixedWindow('09:00', '10:30'),
      schedule: new SingleDateSchedule(LocalDate.fromString('2026-12-10')),
      subtaskTitles: ['Revisar entidades', 'Rodar Vitest'],
      reminderOffsets: [1440, 30]
    })

    expect(task.subtasks).toHaveLength(2)
    expect(task.subtasks[0].position).toBe(0)
    expect(task.subtasks[1].position).toBe(1)
    expect(task.reminders).toHaveLength(2)
    expect(task.timeAllocation.getDurationMinutes()).toBe(90)
  })

  it('tarefas de data unica ficam atrasadas se nao concluidas; diarias nunca acumulam', () => {
    const today = LocalDate.fromString('2026-12-10')

    const singleTask = Task.create({
      categoryId: 'cat-1',
      title: 'Pagar boleto',
      schedule: new SingleDateSchedule(LocalDate.fromString('2026-12-08'))
    })

    const dailyTask = Task.create({
      categoryId: 'cat-1',
      title: 'Treinar na academia',
      schedule: new DailyRecurrenceSchedule(LocalDate.fromString('2026-12-01'), null)
    })

    expect(singleTask.isOverdueOn(today, false)).toBe(true)
    expect(singleTask.isOverdueOn(today, true)).toBe(false)
    expect(dailyTask.isOverdueOn(today, false)).toBe(false)
  })

  it('reordena e remove subtarefas mantendo posicoes sequenciais', () => {
    const task = Task.create({
      categoryId: 'cat-1',
      title: 'Publicar release',
      schedule: new SingleDateSchedule(LocalDate.fromString('2026-12-10')),
      subtaskTitles: ['Build', 'Testes', 'Tag']
    })

    const [s0, s1, s2] = task.subtasks
    task.reorderSubtasks([s2.id, s0.id, s1.id])

    expect(task.subtasks.map((s) => s.title)).toEqual(['Tag', 'Build', 'Testes'])
    expect(task.subtasks.map((s) => s.position)).toEqual([0, 1, 2])

    task.removeSubtask(s0.id)
    expect(task.subtasks.map((s) => s.title)).toEqual(['Tag', 'Testes'])
    expect(task.subtasks.map((s) => s.position)).toEqual([0, 1])
  })

  it('impede lembretes duplicados com o mesmo offset e oculta tarefas arquivadas', () => {
    const date = LocalDate.fromString('2026-12-10')
    const task = Task.create({
      categoryId: 'cat-1',
      title: 'Consulta',
      schedule: new SingleDateSchedule(date),
      reminderOffsets: [30]
    })

    expect(() => task.addReminder(30)).toThrow(DomainError)

    expect(task.isScheduledFor(date)).toBe(true)
    task.archive()
    expect(task.isScheduledFor(date)).toBe(false)
    expect(task.isOverdueOn(LocalDate.fromString('2026-12-12'), false)).toBe(false)
  })
})