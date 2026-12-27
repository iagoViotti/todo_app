import { type ReactElement, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  Bell,
  CalendarArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ListChecks,
  Pencil,
  Repeat,
  Timer,
  Trash2
} from 'lucide-react'
import type { AgendaTaskItemDTO } from '@shared/dtos'
import { CategoryBadge } from '@renderer/components/categories/CategoryBadge'
import { formatDuration, formatShortDate } from '@renderer/utils/dateUtils'
import { SubtaskChecklist } from './SubtaskChecklist'
import styles from './TaskCard.module.css'

interface TaskCardProps {
  item: AgendaTaskItemDTO
  isOverdue?: boolean
  disabled?: boolean
  onToggleStatus: (taskId: string, referenceDate: string) => void
  onToggleSubtask: (taskId: string, subtaskId: string, referenceDate: string) => void
  onAddSubtask?: (taskId: string, title: string) => Promise<boolean>
  onRemoveSubtask?: (taskId: string, subtaskId: string) => void
  onEdit: (item: AgendaTaskItemDTO) => void
  onMoveToToday?: (item: AgendaTaskItemDTO) => void
  onArchive: (taskId: string) => void
  onDelete: (item: AgendaTaskItemDTO) => void
}

export function TaskCard({
  item,
  isOverdue = false,
  disabled = false,
  onToggleStatus,
  onToggleSubtask,
  onAddSubtask,
  onRemoveSubtask,
  onEdit,
  onMoveToToday,
  onArchive,
  onDelete
}: TaskCardProps): ReactElement {
  const [expanded, setExpanded] = useState(false)

  const durationLabel = formatDuration(item.timeAllocation.durationMinutes)
  const dailyEndDate =
    item.scheduleType === 'DAILY' && typeof item.scheduleConfig.endDate === 'string'
      ? item.scheduleConfig.endDate
      : null

  const cardClasses = [
    styles.card,
    item.isCompleted ? styles.cardCompleted : '',
    isOverdue ? styles.cardOverdue : '',
    !isOverdue && item.hasTimeConflict ? styles.cardConflict : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article className={cardClasses}>
      <div className={styles.mainRow}>
        <button
          type="button"
          className={`${styles.checkBtn} ${item.isCompleted ? styles.checkBtnDone : ''}`}
          aria-label={item.isCompleted ? 'Reabrir tarefa' : 'Concluir tarefa'}
          onClick={() => onToggleStatus(item.taskId, item.referenceDate)}
          disabled={disabled}
        >
          {item.isCompleted && <Check size={13} strokeWidth={3} />}
        </button>

        <div className={styles.body}>
          <div className={styles.titleRow}>
            <span className={`${styles.title} ${item.isCompleted ? styles.titleDone : ''}`}>
              {item.title}
            </span>

            <div className={styles.actions}>
              {isOverdue && onMoveToToday && (
                <button
                  type="button"
                  className={styles.moveTodayBtn}
                  onClick={() => onMoveToToday(item)}
                  disabled={disabled}
                  title="Reagendar esta tarefa para hoje"
                >
                  <CalendarArrowUp size={12} />
                  Mover p/ Hoje
                </button>
              )}

              <button
                type="button"
                className={styles.iconBtn}
                title="Editar tarefa"
                aria-label="Editar tarefa"
                onClick={() => onEdit(item)}
                disabled={disabled}
              >
                <Pencil size={14} />
              </button>

              <button
                type="button"
                className={styles.iconBtn}
                title="Arquivar tarefa"
                aria-label="Arquivar tarefa"
                onClick={() => onArchive(item.taskId)}
                disabled={disabled}
              >
                <Archive size={14} />
              </button>

              <button
                type="button"
                className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                title="Excluir tarefa"
                aria-label="Excluir tarefa"
                onClick={() => onDelete(item)}
                disabled={disabled}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {item.description && <p className={styles.description}>{item.description}</p>}

          <div className={styles.metaRow}>
            <CategoryBadge
              name={item.category.name}
              colorHex={item.category.colorHex}
              icon={item.category.icon}
              compact
            />

            {isOverdue && (
              <span className={`${styles.chip} ${styles.chipOverdue}`}>
                Venceu em {formatShortDate(item.referenceDate)}
              </span>
            )}

            {item.timeAllocation.mode === 'FIXED_WINDOW' &&
              item.timeAllocation.startTime &&
              item.timeAllocation.endTime && (
                <span
                  className={`${styles.chip} ${item.hasTimeConflict ? styles.chipConflict : ''}`}
                >
                  {item.hasTimeConflict ? <AlertTriangle size={11} /> : <Clock size={11} />}
                  {item.timeAllocation.startTime} – {item.timeAllocation.endTime}
                  {durationLabel ? ` · ${durationLabel}` : ''}
                  {item.hasTimeConflict ? ' (Conflito)' : ''}
                </span>
              )}

            {item.timeAllocation.mode === 'FLEXIBLE_DURATION' && durationLabel && (
              <span className={styles.chip}>
                <Timer size={11} />~{durationLabel}
              </span>
            )}

            {item.scheduleType === 'DAILY' && (
              <span className={styles.chip}>
                <Repeat size={11} />
                {dailyEndDate ? `Diária até ${formatShortDate(dailyEndDate)}` : 'Diária contínua'}
              </span>
            )}

            {item.reminderOffsets.length > 0 && (
              <span className={styles.chip} title="Lembretes ativos">
                <Bell size={11} />
                {item.reminderOffsets.length}
              </span>
            )}

            <button
              type="button"
              className={`${styles.subtaskToggle} ${item.subtaskProgress.total > 0 ? styles.subtaskToggleHighlight : ''
                }`}
              onClick={() => setExpanded((prev) => !prev)}
            >
              <ListChecks size={13} />
              {item.subtaskProgress.total > 0
                ? `${item.subtaskProgress.completed}/${item.subtaskProgress.total} subtarefas`
                : 'Subtarefas'}
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <SubtaskChecklist
          subtasks={item.subtasks}
          progress={item.subtaskProgress}
          disabled={disabled}
          onToggleSubtask={(subtaskId) =>
            onToggleSubtask(item.taskId, subtaskId, item.referenceDate)
          }
          onAddSubtask={
            onAddSubtask ? (title) => onAddSubtask(item.taskId, title) : undefined
          }
          onRemoveSubtask={
            onRemoveSubtask
              ? (subtaskId) => onRemoveSubtask(item.taskId, subtaskId)
              : undefined
          }
        />
      )}
    </article>
  )
}