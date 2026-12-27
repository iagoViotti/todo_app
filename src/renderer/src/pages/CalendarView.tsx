import { type ReactElement, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { AgendaTaskItemDTO, CategoryDTO, DbConnectionState } from '@shared/dtos'
import { DayInspectorPanel } from '@renderer/components/calendar/DayInspectorPanel'
import { MonthGrid } from '@renderer/components/calendar/MonthGrid'
import { WeekTimeline } from '@renderer/components/calendar/WeekTimeline'
import { useCalendarRange } from '@renderer/hooks/useCalendarRange'
import { formatMonthHeader, formatWeekRangeHeader } from '@renderer/utils/dateUtils'
import styles from './CalendarView.module.css'
import { CategoryIcon, getContrastTextColor } from '@renderer/components/categories/CategoryIcon'

interface CalendarViewProps {
  dbState: DbConnectionState
  categories: CategoryDTO[]
  refreshTrigger: number
  onNewTask: (defaultDate?: string) => void
  onEditTask: (item: AgendaTaskItemDTO) => void
}

export function CalendarView({
  dbState,
  categories,
  refreshTrigger,
  onNewTask,
  onEditTask
}: CalendarViewProps): ReactElement {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined)

  const {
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
    toggleTaskStatus,
    toggleSubtaskStatus,
    addSubtaskInline,
    removeSubtaskInline,
    archiveTask,
    deleteTask
  } = useCalendarRange(dbState, selectedCategoryId, refreshTrigger)

  const disabled = dbState !== 'online'

  const selectedBucket = useMemo(() => {
    if (!calendarData) return null
    return calendarData.days.find((d) => d.date === selectedDate) ?? null
  }, [calendarData, selectedDate])

  const headerLabel =
    mode === 'month'
      ? formatMonthHeader(anchorDate)
      : formatWeekRangeHeader(rangeBounds.startDate, rangeBounds.endDate)

  const handleDeleteTask = (item: AgendaTaskItemDTO): void => {
    const confirmed = window.confirm(`Excluir permanentemente a tarefa "${item.title}"?`)
    if (!confirmed) return
    void deleteTask(item.taskId)
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Planejamento · Visão {mode === 'month' ? 'Mensal' : 'Semanal'}</span>
          <h1 className={styles.title}>{headerLabel}</h1>
        </div>

        <div className={styles.controls}>
          <div className={styles.navGroup}>
            <button
              type="button"
              className={styles.navBtn}
              onClick={goPrev}
              aria-label="Período anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <button type="button" className={styles.navBtn} onClick={goToday}>
              Hoje
            </button>
            <button
              type="button"
              className={styles.navBtn}
              onClick={goNext}
              aria-label="Próximo período"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className={styles.modeGroup} role="group" aria-label="Modo do calendário">
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'month' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('month')}
            >
              Mês
            </button>
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'week' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('week')}
            >
              Semana
            </button>
          </div>
        </div>
      </header>

      <div className={styles.filterBar} role="group" aria-label="Filtrar por categoria">
        <button
          type="button"
          className={`${styles.filterChip} ${!selectedCategoryId ? styles.filterChipAllActive : ''
            }`}
          onClick={() => setSelectedCategoryId(undefined)}
        >
          {!selectedCategoryId && <Check size={14} strokeWidth={2.5} />}
          Todas
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id
          const textColor = getContrastTextColor(cat.colorHex)
          return (
            <button
              key={cat.id}
              type="button"
              className={`${styles.filterChip} ${isSelected ? styles.filterChipCatActive : ''}`}
              style={{ backgroundColor: cat.colorHex, color: textColor }}
              onClick={() =>
                setSelectedCategoryId((prev) => (prev === cat.id ? undefined : cat.id))
              }
            >
              <CategoryIcon name={cat.icon} size={14} color={textColor} />
              {cat.name}
            </button>
          )
        })}
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.errorDismiss} onClick={clearError}>
            Fechar
          </button>
        </div>
      )}

      <div className={styles.workspace}>
        <div>
          {loading && !calendarData ? (
            <div className={styles.loadingBox}>Carregando calendário...</div>
          ) : calendarData ? (
            mode === 'month' ? (
              <MonthGrid
                days={calendarData.days}
                anchorDate={anchorDate}
                today={today}
                selectedDate={selectedDate}
                disabled={disabled}
                onSelectDate={setSelectedDate}
                onNewTaskOnDate={onNewTask}
              />
            ) : (
              <WeekTimeline
                days={calendarData.days}
                today={today}
                selectedDate={selectedDate}
                disabled={disabled}
                onSelectDate={setSelectedDate}
                onNewTaskOnDate={onNewTask}
              />
            )
          ) : (
            <div className={styles.loadingBox}>Aguardando conexão com o SQLite local...</div>
          )}
        </div>

        <DayInspectorPanel
          selectedDate={selectedDate}
          bucket={selectedBucket}
          disabled={disabled}
          onNewTaskOnDate={onNewTask}
          onToggleStatus={(id, date) => void toggleTaskStatus(id, date)}
          onToggleSubtask={(id, subId, date) => void toggleSubtaskStatus(id, subId, date)}
          onAddSubtask={addSubtaskInline}
          onRemoveSubtask={(id, subId) => void removeSubtaskInline(id, subId)}
          onEditTask={onEditTask}
          onArchiveTask={(id) => void archiveTask(id)}
          onDeleteTask={handleDeleteTask}
        />
      </div>
    </div>
  )
}