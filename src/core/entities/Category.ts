import { DomainError } from '../errors/DomainError'

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/

export interface CreateCategoryProps {
  name: string
  colorHex?: string
  icon?: string
}

export interface ReconstituteCategoryProps {
  id: string
  name: string
  colorHex: string
  icon: string
  createdAt: Date
  updatedAt: Date
}

export class Category {
  readonly id: string
  private _name: string
  private _colorHex: string
  private _icon: string
  readonly createdAt: Date
  private _updatedAt: Date

  private constructor(props: ReconstituteCategoryProps) {
    this.id = props.id
    this._name = props.name
    this._colorHex = props.colorHex
    this._icon = props.icon
    this.createdAt = props.createdAt
    this._updatedAt = props.updatedAt
  }

  static create(props: CreateCategoryProps): Category {
    const name = Category.validateName(props.name)
    const colorHex = Category.validateColorHex(props.colorHex ?? '#3B82F6')
    const icon = Category.validateIcon(props.icon ?? 'folder')
    const now = new Date()

    return new Category({
      id: globalThis.crypto.randomUUID(),
      name,
      colorHex,
      icon,
      createdAt: now,
      updatedAt: now
    })
  }

  static reconstitute(props: ReconstituteCategoryProps): Category {
    return new Category({
      ...props,
      name: Category.validateName(props.name),
      colorHex: Category.validateColorHex(props.colorHex),
      icon: Category.validateIcon(props.icon)
    })
  }

  private static validateName(name: string): string {
    const trimmed = name.trim()
    if (!trimmed) {
      throw new DomainError('Category name cannot be empty.')
    }
    if (trimmed.length > 80) {
      throw new DomainError('Category name cannot exceed 80 characters.')
    }
    return trimmed
  }

  private static validateColorHex(colorHex: string): string {
    const trimmed = colorHex.trim()
    if (!HEX_COLOR_REGEX.test(trimmed)) {
      throw new DomainError(`Invalid color hex: "${colorHex}". Expected #RRGGBB.`)
    }
    return trimmed.toUpperCase()
  }

  private static validateIcon(icon: string): string {
    const trimmed = icon.trim()
    if (!trimmed || trimmed.length > 40) {
      throw new DomainError('Category icon must be between 1 and 40 characters.')
    }
    return trimmed
  }

  get name(): string {
    return this._name
  }

  get colorHex(): string {
    return this._colorHex
  }

  get icon(): string {
    return this._icon
  }

  get updatedAt(): Date {
    return this._updatedAt
  }

  rename(newName: string): void {
    this._name = Category.validateName(newName)
    this._updatedAt = new Date()
  }

  updateStyle(colorHex: string, icon: string): void {
    this._colorHex = Category.validateColorHex(colorHex)
    this._icon = Category.validateIcon(icon)
    this._updatedAt = new Date()
  }
}