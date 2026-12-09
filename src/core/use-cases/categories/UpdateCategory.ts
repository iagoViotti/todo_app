import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { Category } from '../../entities/Category'
import { DomainError } from '../../errors/DomainError'

export interface UpdateCategoryInput {
  id: string
  name?: string
  colorHex?: string
  icon?: string
}

export class UpdateCategory {
  constructor(private readonly categoryRepo: ICategoryRepository) {}

  async execute(input: UpdateCategoryInput): Promise<Category> {
    const category = await this.categoryRepo.findById(input.id)
    if (!category) {
      throw new DomainError(`Category "${input.id}" not found.`)
    }

    if (input.name !== undefined) {
      const normalized = input.name.trim()
      const duplicate = await this.categoryRepo.findByName(normalized)
      if (duplicate && duplicate.id !== category.id) {
        throw new DomainError(`Category "${normalized}" already exists.`)
      }
      category.rename(normalized)
    }

    if (input.colorHex !== undefined || input.icon !== undefined) {
      category.updateStyle(
        input.colorHex ?? category.colorHex,
        input.icon ?? category.icon
      )
    }

    await this.categoryRepo.save(category)
    return category
  }
}