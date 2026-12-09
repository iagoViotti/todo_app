import { ICategoryRepository } from '../../contracts/ICategoryRepository'
import { IOccurrenceRepository } from '../../contracts/IOccurrenceRepository'
import { ITaskRepository } from '../../contracts/ITaskRepository'
import { Task } from '../../entities/Task'
import { SingleDateSchedule } from '../../strategies/SingleDateSchedule'
import { LocalDate } from '../../value-objects/LocalDate'
import { AgendaTaskItem, mapTaskToAgendaItem } from './AgendaTypes'

export interface GetTodayAgendaInput {
  today: string
  categoryId?: string
}

export interface TodayAgendaOutput {
  date: string
  summary: {
    totalToday: number
    completedToday: number
    overdueCount: number
  }
  overdue: AgendaTaskItem[]
  fixedWindows: AgendaTaskItem[]
  dailyRoutines: AgendaTaskItem[]
  flexibleAndUnscheduled: AgendaTaskItem[]
}

export class GetTodayAgenda {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly occurrenceRepo: IOccurrenceRepository
  ) {}

  async execute(input: GetTodayAgendaInput): Promise<TodayAgendaOutput> {
    const today = LocalDate.fromString(input.today)
    const [allActiveTasks, categories] = await Promise.all([
      this.taskRepo.findAllActive(),
      this.categoryRepo.findAll()
    ])

    const categoryMap = new Map(categories.map((c) => [c.id, c]))
    const filteredTasks = input.categoryId
      ? allActiveTasks.filter((t) => t.categoryId === input.categoryId)
      : allActiveTasks

    const todayTasks = filteredTasks.filter((t) => t.isScheduledFor(today))
    const overdueCandidates = filteredTasks.filter(
      (t) => t.schedule instanceof SingleDateSchedule && t.schedule.dueDate.isBefore(today)
    )

    let earliestDate = today
    for (const candidate of overdueCandidates) {
      const dueDate = (candidate.schedule as SingleDateSchedule).dueDate
      if (dueDate.isBefore(earliestDate)) {
        earliestDate = dueDate
      }
    }

    const occurrences = await this.occurrenceRepo.findByDateRange(earliestDate, today)
    const occurrenceMap = new Map(
      occurrences.map((o) => [`${o.taskId}::${o.referenceDate.toString()}`, o])
    )

    const overdue: AgendaTaskItem[] = overdueCandidates
      .filter((task) => {
        const dueDate = (task.schedule as SingleDateSchedule).dueDate
        const occ = occurrenceMap.get(`${task.id}::${dueDate.toString()}`)
        return task.isOverdueOn(today, occ?.isCompleted() ?? false)
      })
      .sort((a, b) => {
        const dateA = (a.schedule as SingleDateSchedule).dueDate.toString()
        const dateB = (b.schedule as SingleDateSchedule).dueDate.toString()
        return dateA.localeCompare(dateB)
      })
      .map((task) => {
        const dueDate = (task.schedule as SingleDateSchedule).dueDate
        const occ = occurrenceMap.get(`${task.id}::${dueDate.toString()}`)
        return mapTaskToAgendaItem(task, categoryMap.get(task.categoryId), dueDate, occ, false)
      })

    const fixedWindowTasks: Task[] = todayTasks
      .filter((t) => t.timeAllocation.isFixedWindow())
      .sort((a, b) => {
        const startCmp = (a.timeAllocation.startTime ?? '').localeCompare(
          b.timeAllocation.startTime ?? ''
        )
        if (startCmp !== 0) return startCmp
        return (a.timeAllocation.endTime ?? '').localeCompare(b.timeAllocation.endTime ?? '')
      })

    const fixedWindows: AgendaTaskItem[] = fixedWindowTasks.map((task) => {
      const hasConflict = fixedWindowTasks.some(
        (other) => other.id !== task.id && task.timeAllocation.overlapsWith(other.timeAllocation)
      )
      const occ = occurrenceMap.get(`${task.id}::${today.toString()}`)
      return mapTaskToAgendaItem(task, categoryMap.get(task.categoryId), today, occ, hasConflict)
    })

    const dailyRoutines: AgendaTaskItem[] = todayTasks
      .filter((t) => !t.timeAllocation.isFixedWindow() && t.schedule.type === 'DAILY')
      .map((task) => {
        const occ = occurrenceMap.get(`${task.id}::${today.toString()}`)
        return mapTaskToAgendaItem(task, categoryMap.get(task.categoryId), today, occ, false)
      })

    const flexibleAndUnscheduled: AgendaTaskItem[] = todayTasks
      .filter((t) => !t.timeAllocation.isFixedWindow() && t.schedule.type !== 'DAILY')
      .map((task) => {
        const occ = occurrenceMap.get(`${task.id}::${today.toString()}`)
        return mapTaskToAgendaItem(task, categoryMap.get(task.categoryId), today, occ, false)
      })

    const allTodayItems = [...fixedWindows, ...dailyRoutines, ...flexibleAndUnscheduled]
    const completedToday = allTodayItems.filter((item) => item.isCompleted).length

    return {
      date: today.toString(),
      summary: {
        totalToday: allTodayItems.length,
        completedToday,
        overdueCount: overdue.length
      },
      overdue,
      fixedWindows,
      dailyRoutines,
      flexibleAndUnscheduled
    }
  }
}