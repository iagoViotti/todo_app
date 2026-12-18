import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { IOccurrenceRepository } from '../../contracts/IOccurrenceRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { DomainError } from '../../errors/DomainError'
import { LocalDate } from '../../value-objects/LocalDate'
import { AgendaTaskItem, mapTaskToAgendaItem } from './AgendaTypes'

export interface GetCalendarRangeInput {
  startDate: string
  endDate: string
  categoryId?: string
}

export interface CalendarDayBucket {
  date: string
  totalCount: number
  completedCount: number
  singleDateCount: number
  dailyCount: number
  tasks: AgendaTaskItem[]
}

export interface CalendarRangeOutput {
  startDate: string
  endDate: string
  days: CalendarDayBucket[]
}

export class GetCalendarRange {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly occurrenceRepo: IOccurrenceRepository
  ) { }

  async execute(input: GetCalendarRangeInput): Promise<CalendarRangeOutput> {
    const start = LocalDate.fromString(input.startDate)
    const end = LocalDate.fromString(input.endDate)

    if (end.isBefore(start)) {
      throw new DomainError('Calendar endDate cannot be before startDate.')
    }

    const [allActiveTasks, categories, occurrences] = await Promise.all([
      this.taskRepo.findAllActive(),
      this.categoryRepo.findAll(),
      this.occurrenceRepo.findByDateRange(start, end)
    ])

    const categoryMap = new Map(categories.map((c) => [c.id, c]))
    const occurrenceMap = new Map(
      occurrences.map((o) => [`${o.taskId}::${o.referenceDate.toString()}`, o])
    )
    const filteredTasks = input.categoryId
      ? allActiveTasks.filter((t) => t.categoryId === input.categoryId)
      : allActiveTasks

    const days: CalendarDayBucket[] = []
    let cursor = start

    while (cursor.isOnOrBefore(end)) {
      const dateStr = cursor.toString()
      const dayTasks = filteredTasks.filter((t) => t.isScheduledFor(cursor))
      const fixedForDay = dayTasks.filter((t) => t.timeAllocation.isFixedWindow())

      const items: AgendaTaskItem[] = dayTasks
        .sort((a, b) => {
          const aStart = a.timeAllocation.startTime ?? '99:99'
          const bStart = b.timeAllocation.startTime ?? '99:99'
          return aStart.localeCompare(bStart)
        })
        .map((task) => {
          const hasConflict =
            task.timeAllocation.isFixedWindow() &&
            fixedForDay.some(
              (other) =>
                other.id !== task.id && task.timeAllocation.overlapsWith(other.timeAllocation)
            )
          const occ = occurrenceMap.get(`${task.id}::${dateStr}`)
          return mapTaskToAgendaItem(task, categoryMap.get(task.categoryId), cursor, occ, hasConflict)
        })

      days.push({
        date: dateStr,
        totalCount: items.length,
        completedCount: items.filter((i) => i.isCompleted).length,
        singleDateCount: items.filter((i) => i.scheduleType === 'SINGLE_DATE').length,
        dailyCount: items.filter((i) => i.scheduleType === 'DAILY').length,
        tasks: items
      })

      cursor = cursor.addDays(1)
    }

    return {
      startDate: start.toString(),
      endDate: end.toString(),
      days
    }
  }
}