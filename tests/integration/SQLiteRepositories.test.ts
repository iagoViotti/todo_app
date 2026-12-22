import { resolve } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CreateCategory } from '@core/use-cases/categories/CreateCategory'
import { ToggleOccurrenceStatus } from '@core/use-cases/occurrences/ToggleOccurrenceStatus'
import { ToggleOccurrenceSubtask } from '@core/use-cases/occurrences/ToggleOccurrenceSubtask'
import { CreateTask } from '@core/use-cases/tasks/CreateTask'
import { AddSubtask } from '@core/use-cases/tasks/SubtaskUseCases'
import { GetTodayAgenda } from '@core/use-cases/views/GetTodayAgenda'
import { SQLiteConnectionManager } from '../../src/main/database/SQLiteConnectionManager'
import { SQLiteMigrationRunner } from '../../src/main/database/SQLiteMigrationRunner'
import { SQLiteCategoryRepository } from '../../src/main/database/repositories/SQLiteCategoryRepository'
import { SQLiteOccurrenceRepository } from '../../src/main/database/repositories/SQLiteOccurrenceRepository'
import { SQLiteTaskRepository } from '../../src/main/database/repositories/SQLiteTaskRepository'

const runSqliteTests = process.env.RUN_SQLITE_TESTS === '1'

describe.runIf(runSqliteTests)('SQLite Repositories Integration', () => {
  let manager: SQLiteConnectionManager
  let categoryRepo: SQLiteCategoryRepository
  let taskRepo: SQLiteTaskRepository
  let occurrenceRepo: SQLiteOccurrenceRepository

  beforeAll(() => {
    manager = new SQLiteConnectionManager(':memory:')
    const db = manager.connect()

    const runner = new SQLiteMigrationRunner(
      manager,
      resolve(process.cwd(), 'src/main/database/migrations/sqlite')
    )
    runner.runPending()

    categoryRepo = new SQLiteCategoryRepository(db)
    taskRepo = new SQLiteTaskRepository(db)
    occurrenceRepo = new SQLiteOccurrenceRepository(db)
  })

  afterAll(() => {
    manager.close()
  })

  it('persiste e hidrata categoria, tarefa, subtarefas e ocorrencias sem perder historico', async () => {
    const category = await new CreateCategory(categoryRepo).execute({
      name: 'Trabalho',
      colorHex: '#3B82F6',
      icon: 'briefcase'
    })

    const task = await new CreateTask(taskRepo, categoryRepo).execute({
      categoryId: category.id,
      title: 'Validar persistencia SQLite',
      timeAllocation: { mode: 'FIXED_WINDOW', startTime: '09:00', endTime: '10:30' },
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-22', endDate: '2026-12-31' },
      subtaskTitles: ['Abrir arquivo local', 'Testar transacao'],
      reminderOffsets: [30]
    })

    await new ToggleOccurrenceSubtask(taskRepo, occurrenceRepo).execute({
      taskId: task.id,
      subtaskId: task.subtasks[0].id,
      referenceDate: '2026-12-22'
    })
    await new ToggleOccurrenceStatus(taskRepo, occurrenceRepo).execute({
      taskId: task.id,
      referenceDate: '2026-12-22'
    })

    await new AddSubtask(taskRepo).execute(task.id, 'Confirmar historico preservado')

    const agenda = await new GetTodayAgenda(taskRepo, categoryRepo, occurrenceRepo).execute({
      today: '2026-12-22'
    })

    expect(agenda.fixedWindows).toHaveLength(1)
    expect(agenda.fixedWindows[0].isCompleted).toBe(true)
    expect(agenda.fixedWindows[0].subtasks).toHaveLength(3)
    expect(agenda.fixedWindows[0].subtasks[0].isCompleted).toBe(true)
    expect(agenda.fixedWindows[0].subtaskProgress).toEqual({
      completed: 1,
      total: 3,
      percentage: 33
    })
  })
})