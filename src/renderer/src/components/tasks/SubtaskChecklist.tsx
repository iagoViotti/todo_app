import { type FormEvent, type ReactElement, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import type { AgendaSubtaskDTO } from '@shared/dtos'
import styles from './SubtaskChecklist.module.css'

interface SubtaskChecklistProps {
  subtasks: AgendaSubtaskDTO[]
  progress: { completed: number; total: number; percentage: number }
  disabled?: boolean
  onToggleSubtask: (subtaskId: string) => void
  onAddSubtask?: (title: string) => Promise<boolean>
  onRemoveSubtask?: (subtaskId: string) => void
}

export function SubtaskChecklist({
  subtasks,
  progress,
  disabled = false,
  onToggleSubtask,
  onAddSubtask,
  onRemoveSubtask
}: SubtaskChecklistProps): ReactElement {
  const [newTitle, setNewTitle] = useState('')
  const [adding, setAdding] = useState(false)

  const handleAdd = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const trimmed = newTitle.trim()
    if (!trimmed || !onAddSubtask) return

    setAdding(true)
    try {
      const ok = await onAddSubtask(trimmed)
      if (ok) {
        setNewTitle('')
      }
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className={styles.wrapper}>
      {progress.total > 0 && (
        <div className={styles.progressRow}>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${progress.percentage}%` }} />
          </div>
          <span className={styles.progressText}>
            {progress.completed}/{progress.total} ({progress.percentage}%)
          </span>
        </div>
      )}

      {subtasks.length > 0 && (
        <ul className={styles.list}>
          {subtasks.map((sub) => (
            <li key={sub.id} className={styles.item}>
              <button
                type="button"
                className={styles.toggleBtn}
                onClick={() => onToggleSubtask(sub.id)}
                disabled={disabled}
              >
                <span
                  className={`${styles.checkbox} ${sub.isCompleted ? styles.checkboxChecked : ''}`}
                >
                  {sub.isCompleted && <Check size={11} strokeWidth={3} />}
                </span>
                <span
                  className={`${styles.itemTitle} ${sub.isCompleted ? styles.itemTitleDone : ''}`}
                >
                  {sub.title}
                </span>
              </button>

              {onRemoveSubtask && (
                <button
                  type="button"
                  className={styles.removeBtn}
                  title="Remover subtarefa"
                  aria-label={`Remover subtarefa ${sub.title}`}
                  onClick={() => onRemoveSubtask(sub.id)}
                  disabled={disabled}
                >
                  <X size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {onAddSubtask && (
        <form className={styles.addForm} onSubmit={(e) => void handleAdd(e)}>
          <input
            type="text"
            maxLength={180}
            className={styles.addInput}
            placeholder="Adicionar subtarefa rápida..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            disabled={disabled || adding}
          />
          <button
            type="submit"
            className={styles.addBtn}
            disabled={disabled || adding || !newTitle.trim()}
          >
            <Plus size={13} />
            Adicionar
          </button>
        </form>
      )}
    </div>
  )
}