import { contextBridge, ipcRenderer } from 'electron'
import {
  CreateCategoryDTO,
  CreateTaskDTO,
  SystemNavigationTarget,
  SystemStatusDTO,
  TodoApi,
  UpdateCategoryDTO,
  UpdateTaskDTO
} from '@shared/dtos'
import { IPC_CHANNELS } from '../main/ipc/channels'

const todoApi: TodoApi = {
  categories: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.CATEGORY_LIST),
    create: (input: CreateCategoryDTO) => ipcRenderer.invoke(IPC_CHANNELS.CATEGORY_CREATE, input),
    update: (input: UpdateCategoryDTO) => ipcRenderer.invoke(IPC_CHANNELS.CATEGORY_UPDATE, input),
    delete: (categoryId: string) => ipcRenderer.invoke(IPC_CHANNELS.CATEGORY_DELETE, categoryId)
  },
  tasks: {
    create: (input: CreateTaskDTO) => ipcRenderer.invoke(IPC_CHANNELS.TASK_CREATE, input),
    update: (input: UpdateTaskDTO) => ipcRenderer.invoke(IPC_CHANNELS.TASK_UPDATE, input),
    archive: (taskId: string) => ipcRenderer.invoke(IPC_CHANNELS.TASK_ARCHIVE, taskId),
    delete: (taskId: string) => ipcRenderer.invoke(IPC_CHANNELS.TASK_DELETE, taskId),
    addSubtask: (taskId: string, title: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_ADD, { taskId, title }),
    removeSubtask: (taskId: string, subtaskId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_REMOVE, { taskId, subtaskId }),
    reorderSubtasks: (taskId: string, orderedIds: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_REORDER, { taskId, orderedIds })
  },
  occurrences: {
    toggleStatus: (taskId: string, referenceDate: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.OCCURRENCE_TOGGLE_STATUS, { taskId, referenceDate }),
    toggleSubtask: (taskId: string, subtaskId: string, referenceDate: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.OCCURRENCE_TOGGLE_SUBTASK, {
        taskId,
        subtaskId,
        referenceDate
      })
  },
  views: {
    getTodayAgenda: (today: string, categoryId?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.VIEW_TODAY_AGENDA, { today, categoryId }),
    getCalendarRange: (startDate: string, endDate: string, categoryId?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.VIEW_CALENDAR_RANGE, { startDate, endDate, categoryId })
  },
  system: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_STATUS),
    toggleAutostart: (enabled: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_TOGGLE_AUTOSTART, { enabled }),
    reconnectDb: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_RECONNECT_DB),
    onStatusChange: (listener: (status: SystemStatusDTO) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, status: SystemStatusDTO): void => {
        listener(status)
      }
      ipcRenderer.on(IPC_CHANNELS.SYSTEM_STATUS_EVENT, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.SYSTEM_STATUS_EVENT, handler)
    },
    onNavigate: (listener: (target: SystemNavigationTarget) => void) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        target: SystemNavigationTarget
      ): void => {
        listener(target)
      }
      ipcRenderer.on(IPC_CHANNELS.SYSTEM_NAVIGATE_EVENT, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.SYSTEM_NAVIGATE_EVENT, handler)
    }
  }
}

contextBridge.exposeInMainWorld('todoApi', todoApi)