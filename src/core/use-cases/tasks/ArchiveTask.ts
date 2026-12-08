import { ITaskRepository } from '../../contracts/ITaskRepository'
import { DomainError } from '../../errors/DomainError'

export class ArchiveTask {
  constructor(private readonly taskRepo: ITaskRepository) {}

  async execute(taskId: string): Promise<void> {
    const task = await this.taskRepo.findById(taskId)
    if (!task) {
      throw new DomainError(`Task "${taskId}" not found.`)
    }
    task.archive()
    await this.taskRepo.save(task)
  }
}