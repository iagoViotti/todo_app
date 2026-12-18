import { beforeEach, describe, expect, it } from 'vitest'
import { DomainError } from '@core/errors/DomainError'
import { CreateCategory } from '@core/use-cases/categories/CreateCategory'
import { DeleteCategory } from '@core/use-cases/categories/DeleteCategory'
import { ToggleOccurrenceStatus } from '@core/use-cases/occurrences/ToggleOccurrenceStatus'
import { ToggleOccurrenceSubtask } from '@core/use-cases/occurrences/ToggleOccurrenceSubtask'
import { CreateTask } from '@core/use-cases/tasks/CreateTask'
import { GetCalendarRange } from '@core/use-cases/views/GetCalendarRange'
import { GetTodayAgenda } from '@core/use-cases/views/GetTodayAgenda'
import {
  InMemoryCategoryRepository,
  InMemoryOccurrenceRepository,
  InMemoryTaskRepository
} from './helpers/InMemoryRepositories'

describe('MVP Use Cases', () => {
  let categoryRepo: InMemoryCategoryRepository
  let taskRepo: InMemoryTaskRepository
  let occurrenceRepo: InMemoryOccurrenceRepository

  let createCategory: CreateCategory
  let deleteCategory: DeleteCategory
  let createTask: CreateTask
  let toggleStatus: ToggleOccurrenceStatus
  let toggleSubtask: ToggleOccurrenceSubtask
  let getTodayAgenda: GetTodayAgenda
  let getCalendarRange: GetCalendarRange

  beforeEach(() => {
    categoryRepo = new InMemoryCategoryRepository()
    taskRepo = new InMemoryTaskRepository()
    occurrenceRepo = new InMemoryOccurrenceRepository()

    createCategory = new CreateCategory(categoryRepo)
    deleteCategory = new DeleteCategory(categoryRepo, taskRepo)
    createTask = new CreateTask(taskRepo, categoryRepo)
    toggleStatus = new ToggleOccurrenceStatus(taskRepo, occurrenceRepo)
    toggleSubtask = new ToggleOccurrenceSubtask(taskRepo, occurrenceRepo)
    getTodayAgenda = new GetTodayAgenda(taskRepo, categoryRepo, occurrenceRepo)
    getCalendarRange = new GetCalendarRange(taskRepo, categoryRepo, occurrenceRepo)
  })

  it('impede exclusao de categoria vinculada a tarefas e nomes duplicados', async () => {
    const work = await createCategory.execute({ name: 'Trabalho', colorHex: '#EF4444' })
    await expect(createCategory.execute({ name: 'trabalho' })).rejects.toThrow(DomainError)

    await createTask.execute({
      categoryId: work.id,
      title: 'Deploy',
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-07' }
    })

    await expect(deleteCategory.execute(work.id)).rejects.toThrow(DomainError)
  })

  it('monta Visao Hoje agrupando atrasadas, conflitos de janela, diarias e duracao livre', async () => {
    const work = await createCategory.execute({ name: 'Trabalho', colorHex: '#3B82F6' })
    const health = await createCategory.execute({ name: 'Saude', colorHex: '#10B981' })

    // 1. Atrasada (SINGLE_DATE anterior nao concluida)
    await createTask.execute({
      categoryId: work.id,
      title: 'Enviar nota fiscal',
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-05' }
    })

    // 2. Diaria que comecou antes e nao foi concluida ontem (NAO pode virar atrasada)
    await createTask.execute({
      categoryId: health.id,
      title: 'Treinar na academia',
      timeAllocation: { mode: 'FLEXIBLE_DURATION', estimatedMinutes: 60 },
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-01', endDate: null }
    })

    // 3 e 4. Duas janelas fixas em conflito hoje
    await createTask.execute({
      categoryId: work.id,
      title: 'Daily Standup',
      timeAllocation: { mode: 'FIXED_WINDOW', startTime: '09:00', endTime: '09:30' },
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-01', endDate: null }
    })

    await createTask.execute({
      categoryId: work.id,
      title: 'Call cliente',
      timeAllocation: { mode: 'FIXED_WINDOW', startTime: '09:15', endTime: '10:00' },
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-07' }
    })

    // 5. Duracao livre pontual para hoje
    const study = await createTask.execute({
      categoryId: work.id,
      title: 'Estudar arquitetura Electron',
      timeAllocation: { mode: 'FLEXIBLE_DURATION', estimatedMinutes: 45 },
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-07' }
    })

    await toggleStatus.execute({ taskId: study.id, referenceDate: '2026-12-07' })

    const agenda = await getTodayAgenda.execute({ today: '2026-12-07' })

    expect(agenda.overdue.map((t) => t.title)).toEqual(['Enviar nota fiscal'])
    expect(agenda.fixedWindows.map((t) => t.title)).toEqual(['Daily Standup', 'Call cliente'])
    expect(agenda.fixedWindows.every((t) => t.hasTimeConflict)).toBe(true)
    expect(agenda.dailyRoutines.map((t) => t.title)).toEqual(['Treinar na academia'])
    expect(agenda.flexibleAndUnscheduled.map((t) => t.title)).toEqual([
      'Estudar arquitetura Electron'
    ])
    expect(agenda.summary).toEqual({
      totalToday: 4,
      completedToday: 1,
      overdueCount: 1
    })
  })

  it('isola o estado das subtarefas por data de ocorrencia em tarefas diarias', async () => {
    const personal = await createCategory.execute({ name: 'Pessoal' })
    const routine = await createTask.execute({
      categoryId: personal.id,
      title: 'Rotina matinal',
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-07', endDate: '2026-12-09' },
      subtaskTitles: ['Beber agua', 'Alongar']
    })

    const [firstSub] = routine.subtasks
    await toggleSubtask.execute({
      taskId: routine.id,
      subtaskId: firstSub.id,
      referenceDate: '2026-12-07'
    })

    const day7 = await getTodayAgenda.execute({ today: '2026-12-07' })
    const day8 = await getTodayAgenda.execute({ today: '2026-12-08' })

    expect(day7.dailyRoutines[0].subtaskProgress).toEqual({
      completed: 1,
      total: 2,
      percentage: 50
    })
    expect(day8.dailyRoutines[0].subtaskProgress).toEqual({
      completed: 0,
      total: 2,
      percentage: 0
    })
  })

  it('projeta corretamente o intervalo da Visao Calendario respeitando endDate da diaria', async () => {
    const work = await createCategory.execute({ name: 'Trabalho' })

    const sprintDaily = await createTask.execute({
      categoryId: work.id,
      title: 'Check-in da sprint',
      scheduleType: 'DAILY',
      scheduleConfig: { startDate: '2026-12-07', endDate: '2026-12-08' }
    })

    await createTask.execute({
      categoryId: work.id,
      title: 'Entrega MVP',
      scheduleType: 'SINGLE_DATE',
      scheduleConfig: { dueDate: '2026-12-09' }
    })

    await toggleStatus.execute({ taskId: sprintDaily.id, referenceDate: '2026-12-07' })

    const range = await getCalendarRange.execute({
      startDate: '2026-12-07',
      endDate: '2026-12-09'
    })

    expect(range.days).toHaveLength(3)
    expect(range.days[0]).toMatchObject({
      date: '2026-12-07',
      dailyCount: 1,
      singleDateCount: 0,
      completedCount: 1
    })
    expect(range.days[1]).toMatchObject({
      date: '2026-12-08',
      dailyCount: 1,
      completedCount: 0
    })
    expect(range.days[2]).toMatchObject({
      date: '2026-12-09',
      dailyCount: 0,
      singleDateCount: 1
    })
  })
})