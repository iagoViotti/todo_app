import { useCallback, useEffect, useState } from 'react'
import type { AgendaTaskItemDTO, DbConnectionState, TodayAgendaDTO } from '@shared/dtos'
import { getTodayIsoDate } from '@renderer/utils/dateUtils'

export function useTodayAgenda(
  dbState: DbConnectionState,
  categoryFilterId: string | undefined,
  refreshTrigger: number
): {
  today: string
  agenda: TodayAgendaDTO | null
  loading: boolean
  error: string | null
  clearError: () => void
  reload: () => Promise<void>
  toggleTaskStatus: (taskId: string, referenceDate: string) => Promise<void>
  toggleSubtaskStatus: (taskId: string, subtaskId: string, referenceDate: string) => Promise<void>
  addSubtaskInline: (taskId: string, title: string) => Promise<boolean>
  removeSubtaskInline: (taskId: string, subtaskId: string) => Promise<void>
  moveOverdueToToday: (item: AgendaTaskItemDTO) => Promise<void>
  archiveTask: (taskId: string) => Promise<void>
  deleteTask: (taskId: string) => Promise<void>
} {
  const [today, setToday] = useState<string>(getTodayIsoDate)
  const [agenda, setAgenda] = useState<TodayAgendaDTO | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Atualiza a data automaticamente caso o app fique aberto na bandeja durante a virada do dia
  useEffect(() => {
    const syncDate = (): void => {
      const current = getTodayIsoDate()
      setToday((prev) => (prev === current ? prev : current))
    }

    const timer = window.setInterval(syncDate, 60_000)
    document.addEventListener('visibilitychange', syncDate)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', syncDate)
    }
  }, [])

  const reload = useCallback(async () => {
    if (dbState !== 'online') return
    setLoading(true)
    setError(null)
    try {
      const res = await window.todoApi.views.getTodayAgenda(today, categoryFilterId)
      if (res.ok) {
        setAgenda(res.data)
      } else {
        setError(res.error.message)
      }
    } finally {
      setLoading(false)
    }
  }, [dbState, today, categoryFilterId])

  useEffect(() => {
    if (dbState === 'online') {
      void reload()
    }
  }, [dbState, reload, refreshTrigger])

  const toggleTaskStatus = useCallback(
    async (taskId: string, referenceDate: string) => {
      setError(null)
      const res = await window.todoApi.occurrences.toggleStatus(taskId, referenceDate)
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [reload]
  )

  const toggleSubtaskStatus = useCallback(
    async (taskId: string, subtaskId: string, referenceDate: string) => {
      setError(null)
      const res = await window.todoApi.occurrences.toggleSubtask(
        taskId,
        subtaskId,
        referenceDate
      )
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [reload]
  )

  const addSubtaskInline = useCallback(
    async (taskId: string, title: string): Promise<boolean> => {
      setError(null)
      const res = await window.todoApi.tasks.addSubtask(taskId, title)
      if (!res.ok) {
        setError(res.error.message)
        return false
      }
      await reload()
      return true
    },
    [reload]
  )

  const removeSubtaskInline = useCallback(
    async (taskId: string, subtaskId: string) => {
      setError(null)
      const res = await window.todoApi.tasks.removeSubtask(taskId, subtaskId)
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [reload]
  )

  const moveOverdueToToday = useCallback(
    async (item: AgendaTaskItemDTO) => {
      setError(null)
      const res = await window.todoApi.tasks.update({
        id: item.taskId,
        scheduleType: 'SINGLE_DATE',
        scheduleConfig: { dueDate: today }
      })
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [today, reload]
  )

  const archiveTask = useCallback(
    async (taskId: string) => {
      setError(null)
      const res = await window.todoApi.tasks.archive(taskId)
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [reload]
  )

  const deleteTask = useCallback(
    async (taskId: string) => {
      setError(null)
      const res = await window.todoApi.tasks.delete(taskId)
      if (!res.ok) {
        setError(res.error.message)
        return
      }
      await reload()
    },
    [reload]
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    today,
    agenda,
    loading,
    error,
    clearError,
    reload,
    toggleTaskStatus,
    toggleSubtaskStatus,
    addSubtaskInline,
    removeSubtaskInline,
    moveOverdueToToday,
    archiveTask,
    deleteTask
  }
}