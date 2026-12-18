import { TaskOccurrence } from '../entities/TaskOccurrence'
import { LocalDate } from '../value-objects/LocalDate'

export interface IOccurrenceRepository {
  findByTaskAndDate(taskId: string, referenceDate: LocalDate): Promise<TaskOccurrence | null>
  findByDateRange(startDate: LocalDate, endDate: LocalDate): Promise<TaskOccurrence[]>
  save(occurrence: TaskOccurrence): Promise<void>
}