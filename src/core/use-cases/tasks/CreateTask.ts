import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { Task } from '../../entities/Task'
import { DomainError } from '../../errors/DomainError'
import { ScheduleType } from '../../strategies/IScheduleStrategy'
import { ScheduleStrategyFactory } from '../../strategies/ScheduleStrategyFactory'
import { TimeAllocation, TimeAllocationMode } from '../../value-objects/TimeAllocation'

export interface TimeAllocationInput {
  mode: TimeAllocationMode
  estimatedMinutes?: number | null
  startTime?: string | null
  endTime?: string | null
}

export interface CreateTaskInput {
  categoryId: string
  title: string
  description?: string | null
  timeAllocation?: TimeAllocationInput
  scheduleType: ScheduleType
  scheduleConfig: Record<string, unknown>
  subtaskTitles?: string[]
  reminderOffsets?: number[]
}

export function buildTimeAllocation(input?: TimeAllocationInput): TimeAllocation {
  if (!input || input.mode === 'NONE') {
    return TimeAllocation.none()
  }
  if (input.mode === 'FLEXIBLE_DURATION') {
    if (input.estimatedMinutes == null) {
      throw new DomainError('FLEXIBLE_DURATION requires estimatedMinutes.')
    }
    return TimeAllocation.flexibleDuration(input.estimatedMinutes)
  }
  if (!input.startTime || !input.endTime) {
    throw new DomainError('FIXED_WINDOW requires both startTime and endTime.')
  }
  return TimeAllocation.fixedWindow(input.startTime, input.endTime)
}

export class CreateTask {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly categoryRepo: ICategoryRepository
  ) {}

  async execute(input: CreateTaskInput): Promise<Task> {
    const category = await this.categoryRepo.findById(input.categoryId)
    if (!category) {
      throw new DomainError(`Category "${input.categoryId}" not found.`)
    }

    const timeAllocation = buildTimeAllocation(input.timeAllocation)
    const schedule = ScheduleStrategyFactory.create(input.scheduleType, input.scheduleConfig)

    const task = Task.create({
      categoryId: input.categoryId,
      title: input.title,
      description: input.description ?? null,
      timeAllocation,
      schedule,
      subtaskTitles: input.subtaskTitles,
      reminderOffsets: input.reminderOffsets
    })

    await this.taskRepo.save(task)
    return task
  }
}