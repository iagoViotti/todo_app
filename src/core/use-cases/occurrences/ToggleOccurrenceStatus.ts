import { IOccurrenceRepository } from '../../contracts/IOccurrenceRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { TaskOccurrence } from '../../entities/TaskOccurrence'
import { DomainError } from '../../errors/DomainError'
import { LocalDate } from '../../value-objects/LocalDate'

export interface ToggleOccurrenceStatusInput {
  taskId: string
  referenceDate: string
  now?: Date
}

export class ToggleOccurrenceStatus {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly occurrenceRepo: IOccurrenceRepository
  ) {}

  async execute(input: ToggleOccurrenceStatusInput): Promise<TaskOccurrence> {
    const task = await this.taskRepo.findById(input.taskId)
    if (!task) {
      throw new DomainError(`Task "${input.taskId}" not found.`)
    }

    const date = LocalDate.fromString(input.referenceDate)
    const now = input.now ?? new Date()

    const occurrence =
      (await this.occurrenceRepo.findByTaskAndDate(task.id, date)) ??
      TaskOccurrence.create({ taskId: task.id, referenceDate: date })

    if (occurrence.isCompleted()) {
      occurrence.reopen(now)
    } else {
      occurrence.complete(now)
    }

    await this.occurrenceRepo.save(occurrence)
    return occurrence
  }
}