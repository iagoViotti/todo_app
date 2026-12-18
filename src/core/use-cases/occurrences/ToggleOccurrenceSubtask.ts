import { IOccurrenceRepository } from '../../contracts/IOccurrenceRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { TaskOccurrence } from '../../entities/TaskOccurrence'
import { DomainError } from '../../errors/DomainError'
import { LocalDate } from '../../value-objects/LocalDate'

export interface ToggleOccurrenceSubtaskInput {
  taskId: string
  subtaskId: string
  referenceDate: string
  now?: Date
}

export class ToggleOccurrenceSubtask {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly occurrenceRepo: IOccurrenceRepository
  ) { }

  async execute(input: ToggleOccurrenceSubtaskInput): Promise<TaskOccurrence> {
    const task = await this.taskRepo.findById(input.taskId)
    if (!task) {
      throw new DomainError(`Task "${input.taskId}" not found.`)
    }

    const subtaskExists = task.subtasks.some((s) => s.id === input.subtaskId)
    if (!subtaskExists) {
      throw new DomainError(
        `Subtask "${input.subtaskId}" does not belong to task "${task.id}".`
      )
    }

    const date = LocalDate.fromString(input.referenceDate)
    const now = input.now ?? new Date()

    const occurrence =
      (await this.occurrenceRepo.findByTaskAndDate(task.id, date)) ??
      TaskOccurrence.create({ taskId: task.id, referenceDate: date })

    occurrence.toggleSubtask(input.subtaskId, now)
    await this.occurrenceRepo.save(occurrence)
    return occurrence
  }
}