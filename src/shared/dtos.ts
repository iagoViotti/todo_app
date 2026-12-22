export type TimeAllocationModeDTO = 'NONE' | 'FLEXIBLE_DURATION' | 'FIXED_WINDOW'
export type ScheduleTypeDTO = 'SINGLE_DATE' | 'DAILY'
export type OccurrenceStatusDTO = 'PENDING' | 'COMPLETED' | 'SKIPPED'
export type DbConnectionState = 'connecting' | 'online' | 'offline'

export type IpcErrorCode =
  | 'VALIDATION_ERROR'
  | 'DOMAIN_ERROR'
  | 'DATABASE_OFFLINE'
  | 'INTERNAL_ERROR'

export type IpcResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: IpcErrorCode; message: string } }

export interface CategoryDTO {
  id: string
  name: string
  colorHex: string
  icon: string
  createdAt: string
  updatedAt: string
}

export interface CreateCategoryDTO {
  name: string
  colorHex?: string
  icon?: string
}

export interface UpdateCategoryDTO {
  id: string
  name?: string
  colorHex?: string
  icon?: string
}

export interface TimeAllocationInputDTO {
  mode: TimeAllocationModeDTO
  estimatedMinutes?: number | null
  startTime?: string | null
  endTime?: string | null
}

export interface TimeAllocationDTO {
  mode: TimeAllocationModeDTO
  estimatedMinutes: number | null
  startTime: string | null
  endTime: string | null
  durationMinutes: number | null
}

export interface SubtaskDTO {
  id: string
  taskId: string
  title: string
  position: number
  createdAt: string
}

export interface TaskDTO {
  id: string
  categoryId: string
  title: string
  description: string | null
  timeAllocation: TimeAllocationDTO
  scheduleType: ScheduleTypeDTO
  scheduleConfig: Record<string, unknown>
  subtasks: SubtaskDTO[]
  reminderOffsets: number[]
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateTaskDTO {
  categoryId: string
  title: string
  description?: string | null
  timeAllocation?: TimeAllocationInputDTO
  scheduleType: ScheduleTypeDTO
  scheduleConfig: Record<string, unknown>
  subtaskTitles?: string[]
  reminderOffsets?: number[]
}

export interface UpdateTaskDTO {
  id: string
  categoryId?: string
  title?: string
  description?: string | null
  timeAllocation?: TimeAllocationInputDTO
  scheduleType?: ScheduleTypeDTO
  scheduleConfig?: Record<string, unknown>
  reminderOffsets?: number[]
}

export interface OccurrenceDTO {
  id: string
  taskId: string
  referenceDate: string
  status: OccurrenceStatusDTO
  isCompleted: boolean
  completedAt: string | null
  subtaskStates: Record<string, boolean>
}

export interface AgendaSubtaskDTO {
  id: string
  title: string
  position: number
  isCompleted: boolean
}

export interface AgendaCategorySummaryDTO {
  id: string
  name: string
  colorHex: string
  icon: string
}

export interface AgendaTaskItemDTO {
  taskId: string
  title: string
  description: string | null
  referenceDate: string
  category: AgendaCategorySummaryDTO
  scheduleType: ScheduleTypeDTO
  scheduleConfig: Record<string, unknown>
  timeAllocation: TimeAllocationDTO
  status: OccurrenceStatusDTO
  isCompleted: boolean
  hasTimeConflict: boolean
  subtasks: AgendaSubtaskDTO[]
  subtaskProgress: {
    completed: number
    total: number
    percentage: number
  }
  reminderOffsets: number[]
}

export interface TodayAgendaDTO {
  date: string
  summary: {
    totalToday: number
    completedToday: number
    overdueCount: number
  }
  overdue: AgendaTaskItemDTO[]
  fixedWindows: AgendaTaskItemDTO[]
  dailyRoutines: AgendaTaskItemDTO[]
  flexibleAndUnscheduled: AgendaTaskItemDTO[]
}

export interface CalendarDayBucketDTO {
  date: string
  totalCount: number
  completedCount: number
  singleDateCount: number
  dailyCount: number
  tasks: AgendaTaskItemDTO[]
}

export interface CalendarRangeDTO {
  startDate: string
  endDate: string
  days: CalendarDayBucketDTO[]
}

export interface SystemStatusDTO {
  dbState: DbConnectionState
  dbError: string | null
  autostartEnabled: boolean
}

export type SystemNavigationTarget = 'today' | 'calendar' | 'new-task'

export interface TodoApi {
  categories: {
    list: () => Promise<IpcResponse<CategoryDTO[]>>
    create: (input: CreateCategoryDTO) => Promise<IpcResponse<CategoryDTO>>
    update: (input: UpdateCategoryDTO) => Promise<IpcResponse<CategoryDTO>>
    delete: (categoryId: string) => Promise<IpcResponse<null>>
  }
  tasks: {
    create: (input: CreateTaskDTO) => Promise<IpcResponse<TaskDTO>>
    update: (input: UpdateTaskDTO) => Promise<IpcResponse<TaskDTO>>
    archive: (taskId: string) => Promise<IpcResponse<null>>
    delete: (taskId: string) => Promise<IpcResponse<null>>
    addSubtask: (taskId: string, title: string) => Promise<IpcResponse<SubtaskDTO>>
    removeSubtask: (taskId: string, subtaskId: string) => Promise<IpcResponse<TaskDTO>>
    reorderSubtasks: (taskId: string, orderedIds: string[]) => Promise<IpcResponse<TaskDTO>>
  }
  occurrences: {
    toggleStatus: (taskId: string, referenceDate: string) => Promise<IpcResponse<OccurrenceDTO>>
    toggleSubtask: (
      taskId: string,
      subtaskId: string,
      referenceDate: string
    ) => Promise<IpcResponse<OccurrenceDTO>>
  }
  views: {
    getTodayAgenda: (today: string, categoryId?: string) => Promise<IpcResponse<TodayAgendaDTO>>
    getCalendarRange: (
      startDate: string,
      endDate: string,
      categoryId?: string
    ) => Promise<IpcResponse<CalendarRangeDTO>>
  }
  system: {
    getStatus: () => Promise<IpcResponse<SystemStatusDTO>>
    toggleAutostart: (enabled: boolean) => Promise<IpcResponse<{ autostartEnabled: boolean }>>
    reconnectDb: () => Promise<IpcResponse<SystemStatusDTO>>
    onStatusChange: (listener: (status: SystemStatusDTO) => void) => () => void
    onNavigate: (listener: (target: SystemNavigationTarget) => void) => () => void
  }
}