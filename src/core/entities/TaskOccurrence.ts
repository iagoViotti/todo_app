import { LocalDate } from '../value-objects/LocalDate'

export type OccurrenceStatus = 'PENDING' | 'COMPLETED' | 'SKIPPED'

export interface SubtaskProgress {
  completed: number
  total: number
  percentage: number
}

export interface CreateOccurrenceProps {
  taskId: string
  referenceDate: LocalDate
}

export interface ReconstituteOccurrenceProps {
  id: string
  taskId: string
  referenceDate: LocalDate
  status: OccurrenceStatus
  completedAt: Date | null
  subtaskStates: Map<string, boolean>
  createdAt: Date
  updatedAt: Date
}

export class TaskOccurrence {
  readonly id: string
  readonly taskId: string
  readonly referenceDate: LocalDate
  private _status: OccurrenceStatus
  private _completedAt: Date | null
  private _subtaskStates: Map<string, boolean>
  readonly createdAt: Date
  private _updatedAt: Date

  private constructor(props: ReconstituteOccurrenceProps) {
    this.id = props.id
    this.taskId = props.taskId
    this.referenceDate = props.referenceDate
    this._status = props.status
    this._completedAt = props.completedAt
    this._subtaskStates = new Map(props.subtaskStates)
    this.createdAt = props.createdAt
    this._updatedAt = props.updatedAt
  }

  static create(props: CreateOccurrenceProps): TaskOccurrence {
    const now = new Date()
    return new TaskOccurrence({
      id: globalThis.crypto.randomUUID(),
      taskId: props.taskId,
      referenceDate: props.referenceDate,
      status: 'PENDING',
      completedAt: null,
      subtaskStates: new Map(),
      createdAt: now,
      updatedAt: now
    })
  }

  static reconstitute(props: ReconstituteOccurrenceProps): TaskOccurrence {
    return new TaskOccurrence(props)
  }

  get status(): OccurrenceStatus {
    return this._status
  }

  get completedAt(): Date | null {
    return this._completedAt
  }

  get updatedAt(): Date {
    return this._updatedAt
  }

  get subtaskStates(): ReadonlyMap<string, boolean> {
    return new Map(this._subtaskStates)
  }

  isCompleted(): boolean {
    return this._status === 'COMPLETED'
  }

  complete(at: Date = new Date()): void {
    this._status = 'COMPLETED'
    this._completedAt = at
    this._updatedAt = at
  }

  reopen(at: Date = new Date()): void {
    this._status = 'PENDING'
    this._completedAt = null
    this._updatedAt = at
  }

  skip(at: Date = new Date()): void {
    this._status = 'SKIPPED'
    this._completedAt = null
    this._updatedAt = at
  }

  toggleSubtask(subtaskId: string, at: Date = new Date()): boolean {
    const nextState = !(this._subtaskStates.get(subtaskId) ?? false)
    this._subtaskStates.set(subtaskId, nextState)
    this._updatedAt = at
    return nextState
  }

  isSubtaskCompleted(subtaskId: string): boolean {
    return this._subtaskStates.get(subtaskId) ?? false
  }

  getSubtaskProgress(validSubtaskIds: string[]): SubtaskProgress {
    const total = validSubtaskIds.length
    if (total === 0) {
      return { completed: 0, total: 0, percentage: 0 }
    }

    const completed = validSubtaskIds.filter((id) => this.isSubtaskCompleted(id)).length
    const percentage = Math.round((completed / total) * 100)
    return { completed, total, percentage }
  }
}