import { ICategoryRepository } from '@core/contracts/ICategoryRepository'
import { INotifier, NotificationPayload } from '@core/contracts/INotifier'
import { IOccurrenceRepository } from '@core/contracts/IOccurrenceRepository'
import { ITaskRepository } from '@core/contracts/ITaskRepository'
import { Category } from '@core/entities/Category'
import { Task } from '@core/entities/Task'
import { TaskOccurrence } from '@core/entities/TaskOccurrence'
import { LocalDate } from '@core/value-objects/LocalDate'

export class InMemoryCategoryRepository implements ICategoryRepository {
  private readonly items = new Map<string, Category>()

  async save(category: Category): Promise<void> {
    this.items.set(category.id, category)
  }

  async findAll(): Promise<Category[]> {
    return [...this.items.values()]
  }

  async findById(id: string): Promise<Category | null> {
    return this.items.get(id) ?? null
  }

  async findByName(name: string): Promise<Category | null> {
    const target = name.trim().toLowerCase()
    for (const item of this.items.values()) {
      if (item.name.toLowerCase() === target) return item
    }
    return null
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id)
  }
}

export class InMemoryTaskRepository implements ITaskRepository {
  private readonly items = new Map<string, Task>()

  async save(task: Task): Promise<void> {
    this.items.set(task.id, task)
  }

  async findById(id: string): Promise<Task | null> {
    return this.items.get(id) ?? null
  }

  async findAllActive(): Promise<Task[]> {
    return [...this.items.values()].filter((t) => !t.isArchived)
  }

  async findByCategory(categoryId: string): Promise<Task[]> {
    return [...this.items.values()].filter((t) => t.categoryId === categoryId)
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id)
  }
}

export class InMemoryOccurrenceRepository implements IOccurrenceRepository {
  private readonly items = new Map<string, TaskOccurrence>()

  private key(taskId: string, date: LocalDate): string {
    return `${taskId}::${date.toString()}`
  }

  async findByTaskAndDate(
    taskId: string,
    referenceDate: LocalDate
  ): Promise<TaskOccurrence | null> {
    return this.items.get(this.key(taskId, referenceDate)) ?? null
  }

  async findByDateRange(startDate: LocalDate, endDate: LocalDate): Promise<TaskOccurrence[]> {
    return [...this.items.values()].filter(
      (occ) =>
        occ.referenceDate.isOnOrAfter(startDate) && occ.referenceDate.isOnOrBefore(endDate)
    )
  }

  async save(occurrence: TaskOccurrence): Promise<void> {
    this.items.set(this.key(occurrence.taskId, occurrence.referenceDate), occurrence)
  }
}

export class SpyNotifier implements INotifier {
  readonly notifications: NotificationPayload[] = []

  notify(payload: NotificationPayload): void {
    this.notifications.push(payload)
  }
}