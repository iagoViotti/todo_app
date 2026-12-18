import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { Category } from '../../entities/Category'

export class ListCategories {
  constructor(private readonly categoryRepo: ICategoryRepository) {}

  async execute(): Promise<Category[]> {
    const categories = await this.categoryRepo.findAll()
    return categories.sort((a, b) => a.name.localeCompare(b.name))
  }
}