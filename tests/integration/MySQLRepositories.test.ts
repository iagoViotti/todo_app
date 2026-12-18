import 'dotenv/config'
import { resolve } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CreateCategory } from '@core/use-cases/categories/CreateCategory'
import { ToggleOccurrenceStatus } from '@core/use-cases/occurrences/ToggleOccurrenceStatus'
import { ToggleOccurrenceSubtask } from '@core/use-cases/occurrences/ToggleOccurrenceSubtask'
import { CreateTask } from '@core/use-cases/tasks/CreateTask'
import { AddSubtask } from '@core/use-cases/tasks/SubtaskUseCases'
import { GetTodayAgenda } from '@core/use-cases/views/GetTodayAgenda'
import { MigrationRunner } from '../../src/main/database/MigrationRunner'
import { MySQLConnectionManager } from '../../src/main/database/MySQLConnectionManager'
import { MySQLCategoryRepository } from '../../src/main/database/repositories/MySQLCategoryRepository'
import { MySQLOccurrenceRepository } from '../../src/main/database/repositories/MySQLOccurrenceRepository'
import { MySQLTaskRepository } from '../../src/main/database/repositories/MySQLTaskRepository'

const runDbTests = process.env.RUN_DB_TESTS === '1'

describe.runIf(runDbTests)('MySQL Repositories Integration', () => {
  let manager: MySQLConnectionManager
  let categoryRepo: MySQLCategoryRepository
  let taskRepo: MySQLTaskRepository
  let occurrenceRepo: MySQLOccurrenceRepository

  const createdCategoryIds: string[] = []
  const createdTaskIds: string[] = []

  beforeAll(async () => {
    manager = MySQLConnectionManager.fromEnv()
    const pool = await manager.connectWithRetry({ maxAttempts: 5, initialDelayMs: 500 })

    const runner = new MigrationRunner(
      manager,
      resolve(process.cwd(), 'src/main/database/migrations')
    )
    await runner.runPending()

    categoryRepo = new MySQLCategoryRepository(pool)
    taskRepo = new MySQLTaskRepository(pool)
    occurrenceRepo = new MySQLOccurrenceRepository(pool)
  })

  afterAll(async () => {
    for (const taskId of createdTaskIds) {
      await taskRepo.delete(taskId)
    }
    for (const categoryId of createdCategoryIds) {
      await categoryRepo.delete(categoryId)
    }
    await manager.close()
  })

  it('persiste e hidrata categoria, tarefa com janela fixa, subtarefas e ocorrencias', async () => {
    const uniqueName = `Integracao-${Date.now()}`
    const category = await new CreateCategory(categoryRepo).execute({
      name: uniqueName,
      colorHex: '#10B981',
      icon: 'code'
    })
    createdCategoryIds.push(category.id)

    const task = await new CreateTask(taskRepo, categoryRepo).execute({
      categoryId: category.id,
      title: 'Validar persistencia MySQL',
      description: 'Teste real com pool mysql2',
      timeAllocation: { mode: 'FIXED_WINDOW', startTime: '09:00', endTime: '10:30' },
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-18', endDate: '2026-12-31' },
      subtaskTitles: ['Criar pool', 'Testar transacao'],
      reminderOffsets: [30]
    })
    createdTaskIds.push(task.id)

    // Marca a primeira subtarefa hoje e conclui a tarefa
    const firstSubtask = task.subtasks[0]
    await new ToggleOccurrenceSubtask(taskRepo, occurrenceRepo).execute({
      taskId: task.id,
      subtaskId: firstSubtask.id,
      referenceDate: '2026-12-18'
    })
    await new ToggleOccurrenceStatus(taskRepo, occurrenceRepo).execute({
      taskId: task.id,
      referenceDate: '2026-12-18'
    })

    // Adiciona uma terceira subtarefa e verifica se o historico da primeira foi preservado
    await new AddSubtask(taskRepo).execute(task.id, 'Verificar historico preservado')

    const agenda = await new GetTodayAgenda(taskRepo, categoryRepo, occurrenceRepo).execute({
      today: '2026-12-18',
      categoryId: category.id
    })

    expect(agenda.fixedWindows).toHaveLength(1)
    const item = agenda.fixedWindows[0]
    expect(item.isCompleted).toBe(true)
    expect(item.timeAllocation.startTime).toBe('09:00')
    expect(item.timeAllocation.endTime).toBe('10:30')
    expect(item.timeAllocation.durationMinutes).toBe(90)
    expect(item.subtasks).toHaveLength(3)
    expect(item.subtasks[0].isCompleted).toBe(true)
    expect(item.subtaskProgress).toEqual({ completed: 1, total: 3, percentage: 33 })
  })
})