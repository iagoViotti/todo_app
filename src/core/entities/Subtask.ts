import { DomainError } from '../errors/DomainError'

export interface CreateSubtaskProps {
  taskId: string
  title: string
  position: number
}

export interface ReconstituteSubtaskProps {
  id: string
  taskId: string
  title: string
  position: number
  createdAt: Date
}

export class Subtask {
  readonly id: string
  readonly taskId: string
  private _title: string
  private _position: number
  readonly createdAt: Date

  private constructor(props: ReconstituteSubtaskProps) {
    this.id = props.id
    this.taskId = props.taskId
    this._title = props.title
    this._position = props.position
    this.createdAt = props.createdAt
  }

  static create(props: CreateSubtaskProps): Subtask {
    return new Subtask({
      id: globalThis.crypto.randomUUID(),
      taskId: props.taskId,
      title: Subtask.validateTitle(props.title),
      position: Subtask.validatePosition(props.position),
      createdAt: new Date()
    })
  }

  static reconstitute(props: ReconstituteSubtaskProps): Subtask {
    return new Subtask({
      ...props,
      title: Subtask.validateTitle(props.title),
      position: Subtask.validatePosition(props.position)
    })
  }

  private static validateTitle(title: string): string {
    const trimmed = title.trim()
    if (!trimmed) {
      throw new DomainError('Subtask title cannot be empty.')
    }
    if (trimmed.length > 180) {
      throw new DomainError('Subtask title cannot exceed 180 characters.')
    }
    return trimmed
  }

  private static validatePosition(position: number): number {
    if (!Number.isInteger(position) || position < 0) {
      throw new DomainError('Subtask position must be a non-negative integer.')
    }
    return position
  }

  get title(): string {
    return this._title
  }

  get position(): number {
    return this._position
  }

  rename(newTitle: string): void {
    this._title = Subtask.validateTitle(newTitle)
  }

  setPosition(newPosition: number): void {
    this._position = Subtask.validatePosition(newPosition)
  }
}