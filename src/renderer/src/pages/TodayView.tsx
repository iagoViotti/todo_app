import { type ReactElement, useState } from 'react'
import { AlertTriangle, Check, Clock, Plus, Repeat, Timer } from 'lucide-react'
import type { AgendaTaskItemDTO, CategoryDTO, DbConnectionState } from '@shared/dtos'
import { TaskCard } from '@renderer/components/tasks/TaskCard'
import { useTodayAgenda } from '@renderer/hooks/useTodayAgenda'
import { formatFriendlyDate } from '@renderer/utils/dateUtils'
import styles from './TodayView.module.css'
import { CategoryIcon, getContrastTextColor } from '@renderer/components/categories/CategoryIcon'

interface TodayViewProps {
  dbState: DbConnectionState
  categories: CategoryDTO[]
  refreshTrigger: number
  onNewTask: (defaultDate?: string) => void
  onEditTask: (item: AgendaTaskItemDTO) => void
}

export function TodayView({
  dbState,
  categories,
  refreshTrigger,
  onNewTask,
  onEditTask
}: TodayViewProps): ReactElement {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined)

  const {
    today,
    agenda,
    loading,
    error,
    clearError,
    toggleTaskStatus,
    toggleSubtaskStatus,
    addSubtaskInline,
    removeSubtaskInline,
    moveOverdueToToday,
    archiveTask,
    deleteTask
  } = useTodayAgenda(dbState, selectedCategoryId, refreshTrigger)

  const disabled = dbState !== 'online'

  const handleDeleteTask = (item: AgendaTaskItemDTO): void => {
    const confirmed = window.confirm(`Excluir permanentemente a tarefa "${item.title}"?`)
    if (!confirmed) return
    void deleteTask(item.taskId)
  }

  const totalToday = agenda?.summary.totalToday ?? 0
  const completedToday = agenda?.summary.completedToday ?? 0
  const progressPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0
  const hasAnyConflict = agenda?.fixedWindows.some((t) => t.hasTimeConflict) ?? false

  const isEmpty =
    agenda !== null &&
    agenda.overdue.length === 0 &&
    agenda.fixedWindows.length === 0 &&
    agenda.dailyRoutines.length === 0 &&
    agenda.flexibleAndUnscheduled.length === 0

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Foco diário · {today}</span>
          <h1 className={styles.title}>{formatFriendlyDate(today)}</h1>
        </div>

        <div className={styles.headerRight}>
          <div className={styles.progressBox}>
            <span className={styles.progressLabel}>
              {completedToday}/{totalToday} concluídas ({progressPct}%)
            </span>
            <div className={styles.progressTrack}>
              <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
            </div>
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

      {loading && !agenda ? (
        <div className={styles.emptyState}>
          <span className={styles.emptySubtitle}>Carregando agenda de hoje...</span>
        </div>
      ) : isEmpty ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>Nenhuma tarefa agendada para hoje</h2>
          <p className={styles.emptySubtitle}>
            {selectedCategoryId
              ? 'Não há tarefas para a categoria selecionada hoje. Troque o filtro ou crie uma nova tarefa.'
              : 'Crie uma tarefa com data específica, janela de horário fixa ou rotina diária para começar.'}
          </p>
          <button
            type="button"
            className={styles.emptyAction}
            onClick={() => onNewTask(today)}
            disabled={disabled}
          >
            <Plus size={14} strokeWidth={2.5} />
            Nova Tarefa para Hoje
          </button>
        </div>
      ) : (
        agenda && (
          <div className={styles.sections}>
            {agenda.overdue.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionTitleGroup}>
                    <AlertTriangle size={14} color="var(--status-danger)" />
                    <h2 className={`${styles.sectionTitle} ${styles.sectionTitleDanger}`}>
                      Atrasadas
                    </h2>
                    <span className={styles.sectionCount}>{agenda.overdue.length}</span>
                  </div>
                </div>

                <div className={styles.list}>
                  {agenda.overdue.map((item) => (
                    <TaskCard
                      key={`${item.taskId}-${item.referenceDate}`}
                      item={item}
                      isOverdue
                      disabled={disabled}
                      onToggleStatus={(id, date) => void toggleTaskStatus(id, date)}
                      onToggleSubtask={(id, subId, date) =>
                        void toggleSubtaskStatus(id, subId, date)
                      }
                      onAddSubtask={addSubtaskInline}
                      onRemoveSubtask={(id, subId) => void removeSubtaskInline(id, subId)}
                      onEdit={onEditTask}
                      onMoveToToday={(t) => void moveOverdueToToday(t)}
                      onArchive={(id) => void archiveTask(id)}
                      onDelete={handleDeleteTask}
                    />
                  ))}
                </div>
              </section>
            )}

            {agenda.fixedWindows.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionTitleGroup}>
                    <Clock size={14} color="var(--text-secondary)" />
                    <h2 className={styles.sectionTitle}>Janelas de Horário</h2>
                    <span className={styles.sectionCount}>{agenda.fixedWindows.length}</span>
                  </div>
                  {hasAnyConflict && (
                    <span className={styles.conflictNotice}>
                      <AlertTriangle size={12} />
                      Sobreposição de horários detectada
                    </span>
                  )}
                </div>

                <div className={styles.list}>
                  {agenda.fixedWindows.map((item) => (
                    <TaskCard
                      key={`${item.taskId}-${item.referenceDate}`}
                      item={item}
                      disabled={disabled}
                      onToggleStatus={(id, date) => void toggleTaskStatus(id, date)}
                      onToggleSubtask={(id, subId, date) =>
                        void toggleSubtaskStatus(id, subId, date)
                      }
                      onAddSubtask={addSubtaskInline}
                      onRemoveSubtask={(id, subId) => void removeSubtaskInline(id, subId)}
                      onEdit={onEditTask}
                      onArchive={(id) => void archiveTask(id)}
                      onDelete={handleDeleteTask}
                    />
                  ))}
                </div>
              </section>
            )}

            {agenda.dailyRoutines.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionTitleGroup}>
                    <Repeat size={14} color="var(--text-secondary)" />
                    <h2 className={styles.sectionTitle}>Rotina Diária</h2>
                    <span className={styles.sectionCount}>{agenda.dailyRoutines.length}</span>
                  </div>
                </div>

                <div className={styles.list}>
                  {agenda.dailyRoutines.map((item) => (
                    <TaskCard
                      key={`${item.taskId}-${item.referenceDate}`}
                      item={item}
                      disabled={disabled}
                      onToggleStatus={(id, date) => void toggleTaskStatus(id, date)}
                      onToggleSubtask={(id, subId, date) =>
                        void toggleSubtaskStatus(id, subId, date)
                      }
                      onAddSubtask={addSubtaskInline}
                      onRemoveSubtask={(id, subId) => void removeSubtaskInline(id, subId)}
                      onEdit={onEditTask}
                      onArchive={(id) => void archiveTask(id)}
                      onDelete={handleDeleteTask}
                    />
                  ))}
                </div>
              </section>
            )}

            {agenda.flexibleAndUnscheduled.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionTitleGroup}>
                    <Timer size={14} color="var(--text-secondary)" />
                    <h2 className={styles.sectionTitle}>Duração Livre & Pontuais</h2>
                    <span className={styles.sectionCount}>
                      {agenda.flexibleAndUnscheduled.length}
                    </span>
                  </div>
                </div>

                <div className={styles.list}>
                  {agenda.flexibleAndUnscheduled.map((item) => (
                    <TaskCard
                      key={`${item.taskId}-${item.referenceDate}`}
                      item={item}
                      disabled={disabled}
                      onToggleStatus={(id, date) => void toggleTaskStatus(id, date)}
                      onToggleSubtask={(id, subId, date) =>
                        void toggleSubtaskStatus(id, subId, date)
                      }
                      onAddSubtask={addSubtaskInline}
                      onRemoveSubtask={(id, subId) => void removeSubtaskInline(id, subId)}
                      onEdit={onEditTask}
                      onArchive={(id) => void archiveTask(id)}
                      onDelete={handleDeleteTask}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )
      )}
    </div>
  )
}