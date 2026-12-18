import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { Category, CreateCategoryProps } from '../../entities/Category'
import { DomainError } from '../../errors/DomainError'

export class CreateCategory {
  constructor(private readonly categoryRepo: ICategoryRepository) { }

  async execute(input: CreateCategoryProps): Promise<Category> {
    const existing = await this.categoryRepo.findByName(input.name.trim())
    if (existing) {
      throw new DomainError(`Category "${input.name.trim()}" already exists.`)
    }

    const category = Category.create(input)
    await this.categoryRepo.save(category)
    return category
  }
}