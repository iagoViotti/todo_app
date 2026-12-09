import { Category } from '../../entities/Category'
import { Task } from '../../entities/Task'
import { OccurrenceStatus, SubtaskProgress, TaskOccurrence } from '../../entities/TaskOccurrence'
import { ScheduleType } from '../../strategies/IScheduleStrategy'
import { LocalDate } from '../../value-objects/LocalDate'
import { TimeAllocationMode } from '../../value-objects/TimeAllocation'

export interface AgendaSubtaskItem {
  id: string
  title: string
  position: number
  isCompleted: boolean
}

export interface AgendaCategorySummary {
  id: string
  name: string
  colorHex: string
  icon: string
}

export interface AgendaTaskItem {
  taskId: string
  title: string
  description: string | null
  referenceDate: string
  category: AgendaCategorySummary
  scheduleType: ScheduleType
  scheduleConfig: Record<string, unknown>
  timeAllocation: {
    mode: TimeAllocationMode
    estimatedMinutes: number | null
    startTime: string | null
    endTime: string | null
    durationMinutes: number | null
  }
  status: OccurrenceStatus
  isCompleted: boolean
  hasTimeConflict: boolean
  subtasks: AgendaSubtaskItem[]
  subtaskProgress: SubtaskProgress
  reminderOffsets: number[]
}

export function mapTaskToAgendaItem(
  task: Task,
  category: Category | undefined,
  referenceDate: LocalDate,
  occurrence: TaskOccurrence | undefined,
  hasTimeConflict: boolean
): AgendaTaskItem {
  const validSubtaskIds = task.subtasks.map((s) => s.id)
  const subtasks: AgendaSubtaskItem[] = task.subtasks.map((sub) => ({
    id: sub.id,
    title: sub.title,
    position: sub.position,
    isCompleted: occurrence ? occurrence.isSubtaskCompleted(sub.id) : false
  }))

  const subtaskProgress: SubtaskProgress = occurrence
    ? occurrence.getSubtaskProgress(validSubtaskIds)
    : { completed: 0, total: validSubtaskIds.length, percentage: 0 }

  return {
    taskId: task.id,
    title: task.title,
    description: task.description,
    referenceDate: referenceDate.toString(),
    category: category
      ? {
          id: category.id,
          name: category.name,
          colorHex: category.colorHex,
          icon: category.icon
        }
      : {
          id: task.categoryId,
          name: 'Sem categoria',
          colorHex: '#64748B',
          icon: 'folder'
        },
    scheduleType: task.schedule.type,
    scheduleConfig: task.schedule.serializeConfig(),
    timeAllocation: {
      mode: task.timeAllocation.mode,
      estimatedMinutes: task.timeAllocation.estimatedMinutes,
      startTime: task.timeAllocation.startTime,
      endTime: task.timeAllocation.endTime,
      durationMinutes: task.timeAllocation.getDurationMinutes()
    },
    status: occurrence ? occurrence.status : 'PENDING',
    isCompleted: occurrence ? occurrence.isCompleted() : false,
    hasTimeConflict,
    subtasks,
    subtaskProgress,
    reminderOffsets: task.reminders.map((r) => r.offsetMinutes)
  }
}