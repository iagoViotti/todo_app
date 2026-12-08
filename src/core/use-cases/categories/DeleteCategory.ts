import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { DomainError } from '../../errors/DomainError'

export class DeleteCategory {
  constructor(
    private readonly categoryRepo: ICategoryRepository,
    private readonly taskRepo: ITaskRepository
  ) {}

  async execute(categoryId: string): Promise<void> {
    const category = await this.categoryRepo.findById(categoryId)
    if (!category) {
      throw new DomainError(`Category "${categoryId}" not found.`)
    }

    const linkedTasks = await this.taskRepo.findByCategory(categoryId)
    if (linkedTasks.length > 0) {
      throw new DomainError(
        `Cannot delete category "${category.name}" while it has ${linkedTasks.length} linked task(s).`
      )
    }

    await this.categoryRepo.delete(categoryId)
  }
}