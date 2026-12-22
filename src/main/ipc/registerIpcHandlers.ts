import { ipcMain } from 'electron'
import { ZodError } from 'zod'
import { Category } from '@core/entities/Category'
import { Subtask } from '@core/entities/Subtask'
import { Task } from '@core/entities/Task'
import { TaskOccurrence } from '@core/entities/TaskOccurrence'
import { DomainError } from '@core/errors/DomainError'
import {
  CategoryDTO,
  IpcResponse,
  OccurrenceDTO,
  SubtaskDTO,
  TaskDTO
} from '@shared/dtos'
import { AppContainer, DatabaseOfflineError } from '../container'
import { IPC_CHANNELS } from './channels'
import {
  addSubtaskSchema,
  createCategorySchema,
  createTaskSchema,
  getCalendarRangeSchema,
  getTodayAgendaSchema,
  idParamSchema,
  removeSubtaskSchema,
  reorderSubtasksSchema,
  toggleAutostartSchema,
  toggleOccurrenceStatusSchema,
  toggleOccurrenceSubtaskSchema,
  updateCategorySchema,
  updateTaskSchema
} from './schemas'

function toCategoryDTO(category: Category): CategoryDTO {
  return {
    id: category.id,
    name: category.name,
    colorHex: category.colorHex,
    icon: category.icon,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString()
  }
}

function toSubtaskDTO(subtask: Subtask): SubtaskDTO {
  return {
    id: subtask.id,
    taskId: subtask.taskId,
    title: subtask.title,
    position: subtask.position,
    createdAt: subtask.createdAt.toISOString()
  }
}

function toTaskDTO(task: Task): TaskDTO {
  return {
    id: task.id,
    categoryId: task.categoryId,
    title: task.title,
    description: task.description,
    timeAllocation: {
      mode: task.timeAllocation.mode,
      estimatedMinutes: task.timeAllocation.estimatedMinutes,
      startTime: task.timeAllocation.startTime,
      endTime: task.timeAllocation.endTime,
      durationMinutes: task.timeAllocation.getDurationMinutes()
    },
    scheduleType: task.schedule.type,
    scheduleConfig: task.schedule.serializeConfig(),
    subtasks: task.subtasks.map(toSubtaskDTO),
    reminderOffsets: task.reminders.map((r) => r.offsetMinutes),
    isArchived: task.isArchived,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString()
  }
}

function toOccurrenceDTO(occurrence: TaskOccurrence): OccurrenceDTO {
  return {
    id: occurrence.id,
    taskId: occurrence.taskId,
    referenceDate: occurrence.referenceDate.toString(),
    status: occurrence.status,
    isCompleted: occurrence.isCompleted(),
    completedAt: occurrence.completedAt ? occurrence.completedAt.toISOString() : null,
    subtaskStates: Object.fromEntries(occurrence.subtaskStates.entries())
  }
}

async function handleIpc<T>(fn: () => Promise<T>): Promise<IpcResponse<T>> {
  try {
    const data = await fn()
    return { ok: true, data }
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      return { ok: false, error: { code: 'VALIDATION_ERROR', message: details } }
    }
    if (error instanceof DomainError) {
      return { ok: false, error: { code: 'DOMAIN_ERROR', message: error.message } }
    }
    if (error instanceof DatabaseOfflineError) {
      return { ok: false, error: { code: 'DATABASE_OFFLINE', message: error.message } }
    }
    const message = error instanceof Error ? error.message : 'Unexpected internal error.'
    return { ok: false, error: { code: 'INTERNAL_ERROR', message } }
  }
}

export function registerIpcHandlers(
  container: AppContainer,
  onAutostartChanged?: (enabled: boolean) => void
): void {
  // Categorias
  ipcMain.handle(IPC_CHANNELS.CATEGORY_LIST, () =>
    handleIpc(async () => {
      const list = await container.getUseCases().listCategories.execute()
      return list.map(toCategoryDTO)
    })
  )

  ipcMain.handle(IPC_CHANNELS.CATEGORY_CREATE, (_event, raw) =>
    handleIpc(async () => {
      const input = createCategorySchema.parse(raw)
      const created = await container.getUseCases().createCategory.execute(input)
      return toCategoryDTO(created)
    })
  )

  ipcMain.handle(IPC_CHANNELS.CATEGORY_UPDATE, (_event, raw) =>
    handleIpc(async () => {
      const input = updateCategorySchema.parse(raw)
      const updated = await container.getUseCases().updateCategory.execute(input)
      return toCategoryDTO(updated)
    })
  )

  ipcMain.handle(IPC_CHANNELS.CATEGORY_DELETE, (_event, rawId) =>
    handleIpc(async () => {
      const id = idParamSchema.parse(rawId)
      await container.getUseCases().deleteCategory.execute(id)
      return null
    })
  )

  // Tarefas e Subtarefas
  ipcMain.handle(IPC_CHANNELS.TASK_CREATE, (_event, raw) =>
    handleIpc(async () => {
      const input = createTaskSchema.parse(raw)
      const created = await container.getUseCases().createTask.execute(input)
      return toTaskDTO(created)
    })
  )

  ipcMain.handle(IPC_CHANNELS.TASK_UPDATE, (_event, raw) =>
    handleIpc(async () => {
      const input = updateTaskSchema.parse(raw)
      const updated = await container.getUseCases().updateTask.execute(input)
      return toTaskDTO(updated)
    })
  )

  ipcMain.handle(IPC_CHANNELS.TASK_ARCHIVE, (_event, rawId) =>
    handleIpc(async () => {
      const id = idParamSchema.parse(rawId)
      await container.getUseCases().archiveTask.execute(id)
      return null
    })
  )

  ipcMain.handle(IPC_CHANNELS.TASK_DELETE, (_event, rawId) =>
    handleIpc(async () => {
      const id = idParamSchema.parse(rawId)
      await container.getUseCases().deleteTask.execute(id)
      return null
    })
  )

  ipcMain.handle(IPC_CHANNELS.SUBTASK_ADD, (_event, raw) =>
    handleIpc(async () => {
      const input = addSubtaskSchema.parse(raw)
      const created = await container.getUseCases().addSubtask.execute(input.taskId, input.title)
      return toSubtaskDTO(created)
    })
  )

  ipcMain.handle(IPC_CHANNELS.SUBTASK_REMOVE, (_event, raw) =>
    handleIpc(async () => {
      const input = removeSubtaskSchema.parse(raw)
      const updatedTask = await container
        .getUseCases()
        .removeSubtask.execute(input.taskId, input.subtaskId)
      return toTaskDTO(updatedTask)
    })
  )

  ipcMain.handle(IPC_CHANNELS.SUBTASK_REORDER, (_event, raw) =>
    handleIpc(async () => {
      const input = reorderSubtasksSchema.parse(raw)
      const updatedTask = await container
        .getUseCases()
        .reorderSubtasks.execute(input.taskId, input.orderedIds)
      return toTaskDTO(updatedTask)
    })
  )

  // Ocorrencias
  ipcMain.handle(IPC_CHANNELS.OCCURRENCE_TOGGLE_STATUS, (_event, raw) =>
    handleIpc(async () => {
      const input = toggleOccurrenceStatusSchema.parse(raw)
      const occ = await container.getUseCases().toggleOccurrenceStatus.execute(input)
      return toOccurrenceDTO(occ)
    })
  )

  ipcMain.handle(IPC_CHANNELS.OCCURRENCE_TOGGLE_SUBTASK, (_event, raw) =>
    handleIpc(async () => {
      const input = toggleOccurrenceSubtaskSchema.parse(raw)
      const occ = await container.getUseCases().toggleOccurrenceSubtask.execute(input)
      return toOccurrenceDTO(occ)
    })
  )

  // Visoes
  ipcMain.handle(IPC_CHANNELS.VIEW_TODAY_AGENDA, (_event, raw) =>
    handleIpc(async () => {
      const input = getTodayAgendaSchema.parse(raw)
      return container.getUseCases().getTodayAgenda.execute(input)
    })
  )

  ipcMain.handle(IPC_CHANNELS.VIEW_CALENDAR_RANGE, (_event, raw) =>
    handleIpc(async () => {
      const input = getCalendarRangeSchema.parse(raw)
      return container.getUseCases().getCalendarRange.execute(input)
    })
  )

  // Sistema
  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_STATUS, () =>
    handleIpc(async () => container.getSystemStatus())
  )

  ipcMain.handle(IPC_CHANNELS.SYSTEM_TOGGLE_AUTOSTART, (_event, raw) =>
    handleIpc(async () => {
      const { enabled } = toggleAutostartSchema.parse(raw)
      const autostartEnabled = await container.setAutostart(enabled)
      onAutostartChanged?.(autostartEnabled)
      return { autostartEnabled }
    })
  )

  ipcMain.handle(IPC_CHANNELS.SYSTEM_RECONNECT_DB, () =>
    handleIpc(async () => container.initializeDatabase())
  )
}