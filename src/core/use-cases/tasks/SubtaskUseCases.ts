import { ITaskRepository } from '../../contracts/ITaskRepository'
import { Subtask } from '../../entities/Subtask'
import { Task } from '../../entities/Task'
import { DomainError } from '../../errors/DomainError'

export class AddSubtask {
  constructor(private readonly taskRepo: ITaskRepository) {}

  async execute(taskId: string, title: string): Promise<Subtask> {
    const task = await this.taskRepo.findById(taskId)
    if (!task) {
      throw new DomainError(`Task "${taskId}" not found.`)
    }
    const subtask = task.addSubtask(title)
    await this.taskRepo.save(task)
    return subtask
  }
}

export class RemoveSubtask {
  constructor(private readonly taskRepo: ITaskRepository) {}

  async execute(taskId: string, subtaskId: string): Promise<Task> {
    const task = await this.taskRepo.findById(taskId)
    if (!task) {
      throw new DomainError(`Task "${taskId}" not found.`)
    }
    task.removeSubtask(subtaskId)
    await this.taskRepo.save(task)
    return task
  }
}

export class ReorderSubtasks {
  constructor(private readonly taskRepo: ITaskRepository) {}

  async execute(taskId: string, orderedIds: string[]): Promise<Task> {
    const task = await this.taskRepo.findById(taskId)
    if (!task) {
      throw new DomainError(`Task "${taskId}" not found.`)
    }
    task.reorderSubtasks(orderedIds)
    await this.taskRepo.save(task)
    return task
  }
}