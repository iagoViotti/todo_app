import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { AgendaTaskItemDTO, CalendarDayBucketDTO } from '@shared/dtos'
import { TaskCard } from '@renderer/components/tasks/TaskCard'
import { formatFriendlyDate } from '@renderer/utils/dateUtils'
import styles from './DayInspectorPanel.module.css'

interface DayInspectorPanelProps {
  selectedDate: string
  bucket: CalendarDayBucketDTO | null
  disabled?: boolean
  onNewTaskOnDate: (isoDate: string) => void
  onToggleStatus: (taskId: string, referenceDate: string) => void
  onToggleSubtask: (taskId: string, subtaskId: string, referenceDate: string) => void
  onAddSubtask: (taskId: string, title: string) => Promise<boolean>
  onRemoveSubtask: (taskId: string, subtaskId: string) => void
  onEditTask: (item: AgendaTaskItemDTO) => void
  onArchiveTask: (taskId: string) => void
  onDeleteTask: (item: AgendaTaskItemDTO) => void
}

export function DayInspectorPanel({
  selectedDate,
  bucket,
  disabled = false,
  onNewTaskOnDate,
  onToggleStatus,
  onToggleSubtask,
  onAddSubtask,
  onRemoveSubtask,
  onEditTask,
  onArchiveTask,
  onDeleteTask
}: DayInspectorPanelProps): ReactElement {
  const tasks = bucket?.tasks ?? []
  const completedCount = bucket?.completedCount ?? 0
  const totalCount = bucket?.totalCount ?? 0
  const dailyCount = bucket?.dailyCount ?? 0
  const singleDateCount = bucket?.singleDateCount ?? 0

  return (
    <aside className={styles.panel} aria-label="Detalhes do dia selecionado">
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <span className={styles.eyebrow}>Inspetor do dia · {selectedDate}</span>
            <h2 className={styles.dateTitle}>{formatFriendlyDate(selectedDate)}</h2>
          </div>
        </div>

        <div className={styles.stats}>
          <span className={styles.statChip}>
            {completedCount}/{totalCount} concluídas
          </span>
          <span className={styles.statChip}>{singleDateCount} pontuais</span>
          <span className={styles.statChip}>{dailyCount} diárias</span>
        </div>

        <button
          type="button"
          className={styles.addBtn}
          onClick={() => onNewTaskOnDate(selectedDate)}
          disabled={disabled}
        >
          <Plus size={14} strokeWidth={2.5} />
          Adicionar neste dia
        </button>
      </div>

      <div className={styles.body}>
        {tasks.length === 0 ? (
          <div className={styles.empty}>
            Nenhuma tarefa agendada para esta data. Clique acima para adicionar.
          </div>
        ) : (
          tasks.map((item) => (
            <TaskCard
              key={`${item.taskId}-${item.referenceDate}`}
              item={item}
              disabled={disabled}
              onToggleStatus={onToggleStatus}
              onToggleSubtask={onToggleSubtask}
              onAddSubtask={onAddSubtask}
              onRemoveSubtask={onRemoveSubtask}
              onEdit={onEditTask}
              onArchive={onArchiveTask}
              onDelete={onDeleteTask}
            />
          ))
        )}
      </div>
    </aside>
  )
}