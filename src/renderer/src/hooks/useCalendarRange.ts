import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CalendarRangeDTO, DbConnectionState } from '@shared/dtos'
import {
  getMonthGridRange,
  getTodayIsoDate,
  getWeekGridRange,
  shiftCalendarAnchor
} from '@renderer/utils/dateUtils'

export type CalendarMode = 'month' | 'week'

export function useCalendarRange(
  dbState: DbConnectionState,
  categoryFilterId: string | undefined,
  refreshTrigger: number
): {
  mode: CalendarMode
  setMode: (mode: CalendarMode) => void
  today: string
  anchorDate: string
  selectedDate: string
  setSelectedDate: (isoDate: string) => void
  rangeBounds: { startDate: string; endDate: string }
  calendarData: CalendarRangeDTO | null
  loading: boolean
  error: string | null
  clearError: () => void
  goPrev: () => void
  goNext: () => void
  goToday: () => void
  reload: () => Promise<void>
  toggleTaskStatus: (taskId: string, referenceDate: string) => Promise<void>
  toggleSubtaskStatus: (taskId: string, subtaskId: string, referenceDate: string) => Promise<void>
  addSubtaskInline: (taskId: string, title: string) => Promise<boolean>
  removeSubtaskInline: (taskId: string, subtaskId: string) => Promise<void>
  archiveTask: (taskId: string) => Promise<void>
  deleteTask: (taskId: string) => Promise<void>
} {
  const today = getTodayIsoDate()
  const [mode, setMode] = useState<CalendarMode>('month')
  const [anchorDate, setAnchorDate] = useState<string>(today)
  const [selectedDate, setSelectedDate] = useState<string>(today)
  const [calendarData, setCalendarData] = useState<CalendarRangeDTO | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rangeBounds = useMemo(
    () => (mode === 'month' ? getMonthGridRange(anchorDate) : getWeekGridRange(anchorDate)),
    [mode, anchorDate]
  )

  const reload = useCallback(async () => {
    if (dbState !== 'online') return
    setLoading(true)
    setError(null)
    try {
      const res = await window.todoApi.views.getCalendarRange(
        rangeBounds.startDate,
        rangeBounds.endDate,
        categoryFilterId
      )
      if (res.ok) {
        setCalendarData(res.data)
      } else {
        setError(res.error.message)
      }
    } finally {
      setLoading(false)
    }
  }, [dbState, rangeBounds.startDate, rangeBounds.endDate, categoryFilterId])

  useEffect(() => {
    if (dbState === 'online') {
      void reload()
    }
  }, [dbState, reload, refreshTrigger])

  const goPrev = useCallback(() => {
    const nextAnchor = shiftCalendarAnchor(anchorDate, mode, -1)
    setAnchorDate(nextAnchor)
    setSelectedDate(nextAnchor)
  }, [anchorDate, mode])

  const goNext = useCallback(() => {
    const nextAnchor = shiftCalendarAnchor(anchorDate, mode, 1)
    setAnchorDate(nextAnchor)
    setSelectedDate(nextAnchor)
  }, [anchorDate, mode])

  const goToday = useCallback(() => {
    const current = getTodayIsoDate()
    setAnchorDate(current)
    setSelectedDate(current)
  }, [])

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
    mode,
    setMode,
    today,
    anchorDate,
    selectedDate,
    setSelectedDate,
    rangeBounds,
    calendarData,
    loading,
    error,
    clearError,
    goPrev,
    goNext,
    goToday,
    reload,
    toggleTaskStatus,
    toggleSubtaskStatus,
    addSubtaskInline,
    removeSubtaskInline,
    archiveTask,
    deleteTask
  }
}