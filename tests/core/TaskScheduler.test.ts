import { describe, expect, it } from 'vitest'
import { TaskScheduler } from '@core/services/TaskScheduler'
import { CreateCategory } from '@core/use-cases/categories/CreateCategory'
import { ToggleOccurrenceStatus } from '@core/use-cases/occurrences/ToggleOccurrenceStatus'
import { CreateTask } from '@core/use-cases/tasks/CreateTask'
import {
  InMemoryCategoryRepository,
  InMemoryOccurrenceRepository,
  InMemoryTaskRepository,
  SpyNotifier
} from './helpers/InMemoryRepositories'

describe('TaskScheduler', () => {
  it('dispara lembrete uma unica vez no horario devido e ignora tarefas ja concluidas', async () => {
    const categoryRepo = new InMemoryCategoryRepository()
    const taskRepo = new InMemoryTaskRepository()
    const occurrenceRepo = new InMemoryOccurrenceRepository()
    const notifier = new SpyNotifier()

    const category = await new CreateCategory(categoryRepo).execute({ name: 'Trabalho' })
    const createTask = new CreateTask(taskRepo, categoryRepo)
    const toggleStatus = new ToggleOccurrenceStatus(taskRepo, occurrenceRepo)
    const scheduler = new TaskScheduler(taskRepo, occurrenceRepo, notifier)

    // Tarefa com lembrete 30 min antes das 14:00
    await createTask.execute({
      categoryId: category.id,
      title: 'Reuniao de alinhamento',
      timeAllocation: { mode: 'FIXED_WINDOW', startTime: '14:00', endTime: '14:45' },
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-10' },
      reminderOffsets: [30]
    })

    // Tarefa ja concluida (nao deve notificar)
    const doneTask = await createTask.execute({
      categoryId: category.id,
      title: 'Pagar servidor',
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-10' },
      reminderOffsets: [1440] // 1 dia antes das 09:00
    })
    await toggleStatus.execute({ taskId: doneTask.id, referenceDate: '2026-12-10' })

    // Antes das 13:30: nenhum disparo
    const before = await scheduler.checkAndDispatchDueReminders(new Date(2026, 11, 10, 13, 29, 0))
    expect(before).toBe(0)
    expect(notifier.notifications).toHaveLength(0)

    // As 13:30: dispara exatamente 1 lembrete
    const atTrigger = await scheduler.checkAndDispatchDueReminders(new Date(2026, 11, 10, 13, 30, 0))
    expect(atTrigger).toBe(1)
    expect(notifier.notifications[0].title).toContain('Reuniao de alinhamento')

    // As 13:31: nao duplica notificacao
    const after = await scheduler.checkAndDispatchDueReminders(new Date(2026, 11, 10, 13, 31, 0))
    expect(after).toBe(0)
    expect(notifier.notifications).toHaveLength(1)
  })
})