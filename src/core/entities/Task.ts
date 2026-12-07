import { DomainError } from '../errors/DomainError'
import { IScheduleStrategy } from '../strategies/IScheduleStrategy'
import { SingleDateSchedule } from '../strategies/SingleDateSchedule'
import { LocalDate } from '../value-objects/LocalDate'
import { TimeAllocation } from '../value-objects/TimeAllocation'
import { Reminder } from './Reminder'
import { Subtask } from './Subtask'

export interface CreateTaskProps {
  categoryId: string
  title: string
  description?: string | null
  timeAllocation?: TimeAllocation
  schedule: IScheduleStrategy
  subtaskTitles?: string[]
  reminderOffsets?: number[]
}

export interface UpdateTaskProps {
  categoryId?: string
  title?: string
  description?: string | null
  timeAllocation?: TimeAllocation
  schedule?: IScheduleStrategy
}

export interface ReconstituteTaskProps {
  id: string
  categoryId: string
  title: string
  description: string | null
  timeAllocation: TimeAllocation
  schedule: IScheduleStrategy
  subtasks: Subtask[]
  reminders: Reminder[]
  isArchived: boolean
  createdAt: Date
  updatedAt: Date
}

export class Task {
  readonly id: string
  private _categoryId: string
  private _title: string
  private _description: string | null
  private _timeAllocation: TimeAllocation
  private _schedule: IScheduleStrategy
  private _subtasks: Subtask[]
  private _reminders: Reminder[]
  private _isArchived: boolean
  readonly createdAt: Date
  private _updatedAt: Date

  private constructor(props: ReconstituteTaskProps) {
    this.id = props.id
    this._categoryId = props.categoryId
    this._title = props.title
    this._description = props.description
    this._timeAllocation = props.timeAllocation
    this._schedule = props.schedule
    this._subtasks = [...props.subtasks].sort((a, b) => a.position - b.position)
    this._reminders = [...props.reminders]
    this._isArchived = props.isArchived
    this.createdAt = props.createdAt
    this._updatedAt = props.updatedAt
  }

  static create(props: CreateTaskProps): Task {
    const id = globalThis.crypto.randomUUID()
    const now = new Date()

    const task = new Task({
      id,
      categoryId: Task.validateCategoryId(props.categoryId),
      title: Task.validateTitle(props.title),
      description: Task.normalizeDescription(props.description ?? null),
      timeAllocation: props.timeAllocation ?? TimeAllocation.none(),
      schedule: props.schedule,
      subtasks: [],
      reminders: [],
      isArchived: false,
      createdAt: now,
      updatedAt: now
    })

    for (const title of props.subtaskTitles ?? []) {
      task.addSubtask(title)
    }

    for (const offset of props.reminderOffsets ?? []) {
      task.addReminder(offset)
    }

    return task
  }

  static reconstitute(props: ReconstituteTaskProps): Task {
    return new Task({
      ...props,
      categoryId: Task.validateCategoryId(props.categoryId),
      title: Task.validateTitle(props.title),
      description: Task.normalizeDescription(props.description)
    })
  }

  private static validateCategoryId(categoryId: string): string {
    const trimmed = categoryId.trim()
    if (!trimmed) {
      throw new DomainError('Task must belong to a valid category.')
    }
    return trimmed
  }

  private static validateTitle(title: string): string {
    const trimmed = title.trim()
    if (!trimmed) {
      throw new DomainError('Task title cannot be empty.')
    }
    if (trimmed.length > 180) {
      throw new DomainError('Task title cannot exceed 180 characters.')
    }
    return trimmed
  }

  private static normalizeDescription(description: string | null): string | null {
    if (description === null) return null
    const trimmed = description.trim()
    return trimmed.length > 0 ? trimmed : null
  }

  get categoryId(): string {
    return this._categoryId
  }

  get title(): string {
    return this._title
  }

  get description(): string | null {
    return this._description
  }

  get timeAllocation(): TimeAllocation {
    return this._timeAllocation
  }

  get schedule(): IScheduleStrategy {
    return this._schedule
  }

  get subtasks(): readonly Subtask[] {
    return [...this._subtasks]
  }

  get reminders(): readonly Reminder[] {
    return [...this._reminders]
  }

  get isArchived(): boolean {
    return this._isArchived
  }

  get updatedAt(): Date {
    return this._updatedAt
  }

  isScheduledFor(date: LocalDate): boolean {
    if (this._isArchived) return false
    return this._schedule.isActiveOn(date)
  }

  /**
   * Regra de negocio do MVP:
   * Apenas tarefas de data unica (SINGLE_DATE) acumulam como atrasadas.
   * Tarefas diarias (DAILY) nunca acumulam de um dia para outro.
   */
  isOverdueOn(today: LocalDate, isCompletedOnDueDate: boolean): boolean {
    if (this._isArchived || isCompletedOnDueDate) return false
    if (!(this._schedule instanceof SingleDateSchedule)) return false
    return this._schedule.dueDate.isBefore(today)
  }

  updateDetails(props: UpdateTaskProps): void {
    if (props.categoryId !== undefined) {
      this._categoryId = Task.validateCategoryId(props.categoryId)
    }
    if (props.title !== undefined) {
      this._title = Task.validateTitle(props.title)
    }
    if (props.description !== undefined) {
      this._description = Task.normalizeDescription(props.description)
    }
    if (props.timeAllocation !== undefined) {
      this._timeAllocation = props.timeAllocation
    }
    if (props.schedule !== undefined) {
      this._schedule = props.schedule
    }
    this._updatedAt = new Date()
  }

  addSubtask(title: string): Subtask {
    const subtask = Subtask.create({
      taskId: this.id,
      title,
      position: this._subtasks.length
    })
    this._subtasks.push(subtask)
    this._updatedAt = new Date()
    return subtask
  }

  removeSubtask(subtaskId: string): void {
    const index = this._subtasks.findIndex((s) => s.id === subtaskId)
    if (index === -1) {
      throw new DomainError(`Subtask "${subtaskId}" not found in task "${this.id}".`)
    }

    this._subtasks.splice(index, 1)
    this._subtasks.forEach((subtask, idx) => subtask.setPosition(idx))
    this._updatedAt = new Date()
  }

  reorderSubtasks(orderedIds: string[]): void {
    const uniqueIds = new Set(orderedIds)
    if (orderedIds.length !== this._subtasks.length || uniqueIds.size !== this._subtasks.length) {
      throw new DomainError('Ordered IDs must match all existing subtasks without duplicates.')
    }

    const subtaskMap = new Map(this._subtasks.map((s) => [s.id, s]))
    const reordered: Subtask[] = []

    for (let i = 0; i < orderedIds.length; i++) {
      const subtask = subtaskMap.get(orderedIds[i])
      if (!subtask) {
        throw new DomainError(`Subtask "${orderedIds[i]}" does not belong to this task.`)
      }
      subtask.setPosition(i)
      reordered.push(subtask)
    }

    this._subtasks = reordered
    this._updatedAt = new Date()
  }

  addReminder(offsetMinutes: number): Reminder {
    const duplicate = this._reminders.some((r) => r.offsetMinutes === offsetMinutes)
    if (duplicate) {
      throw new DomainError(`Reminder with offset ${offsetMinutes} minutes already exists.`)
    }

    const reminder = Reminder.create({ taskId: this.id, offsetMinutes })
    this._reminders.push(reminder)
    this._updatedAt = new Date()
    return reminder
  }

  removeReminder(reminderId: string): void {
    const index = this._reminders.findIndex((r) => r.id === reminderId)
    if (index === -1) {
      throw new DomainError(`Reminder "${reminderId}" not found in task "${this.id}".`)
    }

    this._reminders.splice(index, 1)
    this._updatedAt = new Date()
  }

  archive(): void {
    this._isArchived = true
    this._updatedAt = new Date()
  }

  unarchive(): void {
    this._isArchived = false
    this._updatedAt = new Date()
  }
}