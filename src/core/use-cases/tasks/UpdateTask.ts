import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { Task } from '../../entities/Task'
import { DomainError } from '../../errors/DomainError'
import { ScheduleType } from '../../strategies/IScheduleStrategy'
import { ScheduleStrategyFactory } from '../../strategies/ScheduleStrategyFactory'
import { buildTimeAllocation, TimeAllocationInput } from './CreateTask'

export interface UpdateTaskInput {
  id: string
  categoryId?: string
  title?: string
  description?: string | null
  timeAllocation?: TimeAllocationInput
  scheduleType?: ScheduleType
  scheduleConfig?: Record<string, unknown>
  reminderOffsets?: number[]
}

export class UpdateTask {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly categoryRepo: ICategoryRepository
  ) {}

  async execute(input: UpdateTaskInput): Promise<Task> {
    const task = await this.taskRepo.findById(input.id)
    if (!task) {
      throw new DomainError(`Task "${input.id}" not found.`)
    }

    if (input.categoryId !== undefined) {
      const category = await this.categoryRepo.findById(input.categoryId)
      if (!category) {
        throw new DomainError(`Category "${input.categoryId}" not found.`)
      }
    }

    const schedule =
      input.scheduleType && input.scheduleConfig
        ? ScheduleStrategyFactory.create(input.scheduleType, input.scheduleConfig)
        : undefined

    const timeAllocation =
      input.timeAllocation !== undefined
        ? buildTimeAllocation(input.timeAllocation)
        : undefined

    task.updateDetails({
      categoryId: input.categoryId,
      title: input.title,
      description: input.description,
      timeAllocation,
      schedule
    })

    if (input.reminderOffsets !== undefined) {
      const desired = new Set(input.reminderOffsets)
      for (const existing of [...task.reminders]) {
        if (!desired.has(existing.offsetMinutes)) {
          task.removeReminder(existing.id)
        }
      }
      const currentOffsets = new Set(task.reminders.map((r) => r.offsetMinutes))
      for (const offset of desired) {
        if (!currentOffsets.has(offset)) {
          task.addReminder(offset)
        }
      }
    }

    await this.taskRepo.save(task)
    return task
  }
}