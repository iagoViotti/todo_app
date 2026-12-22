import { type FormEvent, type ReactElement, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react'
import type {
  AgendaTaskItemDTO,
  CategoryDTO,
  ScheduleTypeDTO,
  TimeAllocationInputDTO,
  TimeAllocationModeDTO
} from '@shared/dtos'
import {
  calculateTimeWindowMinutes,
  formatDuration,
  formatReminderOffset,
  getTodayIsoDate
} from '@renderer/utils/dateUtils'
import styles from './TaskFormModal.module.css'

interface DraftSubtask {
  localKey: string
  existingId: string | null
  title: string
}

interface TaskFormModalProps {
  isOpen: boolean
  categories: CategoryDTO[]
  editingTask: AgendaTaskItemDTO | null
  defaultDate?: string
  onClose: () => void
  onSaved: () => void
}

const DURATION_PRESETS = [15, 30, 45, 60, 90, 120]
const REMINDER_PRESETS = [
  { label: 'Na hora', minutes: 0 },
  { label: '15 min antes', minutes: 15 },
  { label: '30 min antes', minutes: 30 },
  { label: '1h antes', minutes: 60 },
  { label: '1 dia antes', minutes: 1440 }
]

export function TaskFormModal({
  isOpen,
  categories,
  editingTask,
  defaultDate,
  onClose,
  onSaved
}: TaskFormModalProps): ReactElement | null {
  const fallbackDate = defaultDate ?? getTodayIsoDate()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')

  const [scheduleType, setScheduleType] = useState<ScheduleTypeDTO>('SINGLE_DATE')
  const [dueDate, setDueDate] = useState(fallbackDate)
  const [startDate, setStartDate] = useState(fallbackDate)
  const [hasEndDate, setHasEndDate] = useState(false)
  const [endDate, setEndDate] = useState(fallbackDate)

  const [timeMode, setTimeMode] = useState<TimeAllocationModeDTO>('NONE')
  const [estimatedMinutes, setEstimatedMinutes] = useState('30')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')

  const [reminderOffsets, setReminderOffsets] = useState<number[]>([])
  const [customReminder, setCustomReminder] = useState('')

  const [subtasks, setSubtasks] = useState<DraftSubtask[]>([])
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return

    const baseDate = defaultDate ?? getTodayIsoDate()
    setError(null)
    setCustomReminder('')
    setNewSubtaskTitle('')

    if (editingTask) {
      setTitle(editingTask.title)
      setDescription(editingTask.description ?? '')
      setCategoryId(editingTask.category.id)
      setScheduleType(editingTask.scheduleType)

      if (editingTask.scheduleType === 'SINGLE_DATE') {
        const cfgDue =
          typeof editingTask.scheduleConfig.dueDate === 'string'
            ? editingTask.scheduleConfig.dueDate
            : editingTask.referenceDate
        setDueDate(cfgDue)
        setStartDate(cfgDue)
        setHasEndDate(false)
        setEndDate(cfgDue)
      } else {
        const cfgStart =
          typeof editingTask.scheduleConfig.startDate === 'string'
            ? editingTask.scheduleConfig.startDate
            : baseDate
        const cfgEnd =
          typeof editingTask.scheduleConfig.endDate === 'string'
            ? editingTask.scheduleConfig.endDate
            : null
        setDueDate(baseDate)
        setStartDate(cfgStart)
        setHasEndDate(cfgEnd !== null)
        setEndDate(cfgEnd ?? cfgStart)
      }

      setTimeMode(editingTask.timeAllocation.mode)
      setEstimatedMinutes(String(editingTask.timeAllocation.estimatedMinutes ?? 30))
      setStartTime(editingTask.timeAllocation.startTime ?? '09:00')
      setEndTime(editingTask.timeAllocation.endTime ?? '10:00')
      setReminderOffsets([...editingTask.reminderOffsets].sort((a, b) => a - b))
      setSubtasks(
        editingTask.subtasks.map((s) => ({
          localKey: s.id,
          existingId: s.id,
          title: s.title
        }))
      )
    } else {
      setTitle('')
      setDescription('')
      setCategoryId(categories[0]?.id ?? '')
      setScheduleType('SINGLE_DATE')
      setDueDate(baseDate)
      setStartDate(baseDate)
      setHasEndDate(false)
      setEndDate(baseDate)
      setTimeMode('NONE')
      setEstimatedMinutes('30')
      setStartTime('09:00')
      setEndTime('10:00')
      setReminderOffsets([30])
      setSubtasks([])
    }
  }, [isOpen, editingTask, defaultDate, categories])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !submitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, submitting, onClose])

  if (!isOpen) return null

  const windowMinutes =
    timeMode === 'FIXED_WINDOW' ? calculateTimeWindowMinutes(startTime, endTime) : null

  const toggleReminderPreset = (minutes: number): void => {
    setReminderOffsets((prev) =>
      prev.includes(minutes)
        ? prev.filter((item) => item !== minutes)
        : [...prev, minutes].sort((a, b) => a - b)
    )
  }

  const handleAddCustomReminder = (): void => {
    const parsed = Number(customReminder)
    if (!Number.isInteger(parsed) || parsed < 0) {
      setError('O lembrete personalizado deve ser um número inteiro de minutos (0 ou maior).')
      return
    }
    setError(null)
    if (!reminderOffsets.includes(parsed)) {
      setReminderOffsets((prev) => [...prev, parsed].sort((a, b) => a - b))
    }
    setCustomReminder('')
  }

  const handleAddDraftSubtask = (): void => {
    const trimmed = newSubtaskTitle.trim()
    if (!trimmed) return
    setSubtasks((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        existingId: null,
        title: trimmed
      }
    ])
    setNewSubtaskTitle('')
  }

  const moveSubtask = (index: number, direction: -1 | 1): void => {
    const target = index + direction
    if (target < 0 || target >= subtasks.length) return
    setSubtasks((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  const removeDraftSubtask = (localKey: string): void => {
    setSubtasks((prev) => prev.filter((item) => item.localKey !== localKey))
  }

  const buildTimeAllocationPayload = (): TimeAllocationInputDTO | null => {
    if (timeMode === 'NONE') {
      return { mode: 'NONE' }
    }
    if (timeMode === 'FLEXIBLE_DURATION') {
      const parsed = Number(estimatedMinutes)
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setError('Informe uma duração livre válida em minutos (maior que zero).')
        return null
      }
      return { mode: 'FLEXIBLE_DURATION', estimatedMinutes: parsed }
    }
    if (windowMinutes === null) {
      setError('O horário de término da janela deve ser posterior ao horário de início.')
      return null
    }
    return { mode: 'FIXED_WINDOW', startTime, endTime }
  }

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe um título para a tarefa.')
      return
    }
    if (!categoryId) {
      setError('Selecione uma categoria (ou crie uma na aba Categorias).')
      return
    }

    const timeAllocation = buildTimeAllocationPayload()
    if (!timeAllocation) return

    if (scheduleType === 'DAILY' && hasEndDate && endDate < startDate) {
      setError('A data limite da tarefa diária não pode ser anterior à data de início.')
      return
    }

    const scheduleConfig: Record<string, unknown> =
      scheduleType === 'SINGLE_DATE'
        ? { dueDate }
        : { startDate, endDate: hasEndDate ? endDate : null }

    setSubmitting(true)
    try {
      if (!editingTask) {
        const res = await window.todoApi.tasks.create({
          categoryId,
          title: trimmedTitle,
          description: description.trim() || null,
          timeAllocation,
          scheduleType,
          scheduleConfig,
          subtaskTitles: subtasks.map((s) => s.title),
          reminderOffsets
        })

        if (!res.ok) {
          setError(res.error.message)
          return
        }
      } else {
        const updateRes = await window.todoApi.tasks.update({
          id: editingTask.taskId,
          categoryId,
          title: trimmedTitle,
          description: description.trim() || null,
          timeAllocation,
          scheduleType,
          scheduleConfig,
          reminderOffsets
        })

        if (!updateRes.ok) {
          setError(updateRes.error.message)
          return
        }

        // Sincroniza subtarefas preservando IDs existentes (mantém histórico de ocorrências)
        const keptExistingIds = new Set(
          subtasks.map((s) => s.existingId).filter((id): id is string => id !== null)
        )

        for (const original of editingTask.subtasks) {
          if (!keptExistingIds.has(original.id)) {
            const remRes = await window.todoApi.tasks.removeSubtask(
              editingTask.taskId,
              original.id
            )
            if (!remRes.ok) {
              setError(remRes.error.message)
              return
            }
          }
        }

        const finalOrderedIds: string[] = []
        for (const item of subtasks) {
          if (item.existingId) {
            finalOrderedIds.push(item.existingId)
          } else {
            const addRes = await window.todoApi.tasks.addSubtask(editingTask.taskId, item.title)
            if (!addRes.ok) {
              setError(addRes.error.message)
              return
            }
            finalOrderedIds.push(addRes.data.id)
          }
        }

        if (finalOrderedIds.length > 1) {
          const reorderRes = await window.todoApi.tasks.reorderSubtasks(
            editingTask.taskId,
            finalOrderedIds
          )
          if (!reorderRes.ok) {
            setError(reorderRes.error.message)
            return
          }
        }
      }

      onSaved()
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose()
        }
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <div className={styles.header}>
          <h2 id="task-modal-title" className={styles.headerTitle}>
            {editingTask ? 'Editar Tarefa' : 'Nova Tarefa'}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={submitting}
            aria-label="Fechar modal"
          >
            <X size={16} />
          </button>
        </div>

        <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
          <div className={styles.body}>
            {error && (
              <div className={styles.errorBox} role="alert">
                {error}
              </div>
            )}

            <div className={styles.section}>
              <label htmlFor="task-title" className={styles.label}>
                Título
              </label>
              <input
                id="task-title"
                type="text"
                maxLength={180}
                className={styles.input}
                placeholder="Ex.: Revisar PR do cliente, Treinar pernas..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                disabled={submitting}
              />
            </div>

            <div className={styles.row2}>
              <div className={styles.section}>
                <label htmlFor="task-category" className={styles.label}>
                  Categoria
                </label>
                <select
                  id="task-category"
                  className={styles.select}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={submitting || categories.length === 0}
                >
                  {categories.length === 0 ? (
                    <option value="">Nenhuma categoria disponível</option>
                  ) : (
                    categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className={styles.section}>
                <span className={styles.label}>Agendamento</span>
                <div className={styles.segmented}>
                  <button
                    type="button"
                    className={`${styles.segmentBtn} ${scheduleType === 'SINGLE_DATE' ? styles.segmentBtnActive : ''
                      }`}
                    onClick={() => setScheduleType('SINGLE_DATE')}
                    disabled={submitting}
                  >
                    Data Específica
                  </button>
                  <button
                    type="button"
                    className={`${styles.segmentBtn} ${scheduleType === 'DAILY' ? styles.segmentBtnActive : ''
                      }`}
                    onClick={() => setScheduleType('DAILY')}
                    disabled={submitting}
                  >
                    Todo Dia
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.subPanel}>
              {scheduleType === 'SINGLE_DATE' ? (
                <div className={styles.section}>
                  <label htmlFor="task-due-date" className={styles.label}>
                    Data da tarefa
                  </label>
                  <input
                    id="task-due-date"
                    type="date"
                    className={styles.input}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    disabled={submitting}
                  />
                </div>
              ) : (
                <>
                  <div className={styles.row2}>
                    <div className={styles.section}>
                      <label htmlFor="task-start-date" className={styles.label}>
                        Começa em
                      </label>
                      <input
                        id="task-start-date"
                        type="date"
                        className={styles.input}
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        disabled={submitting}
                      />
                    </div>

                    {hasEndDate && (
                      <div className={styles.section}>
                        <label htmlFor="task-end-date" className={styles.label}>
                          Repetir até
                        </label>
                        <input
                          id="task-end-date"
                          type="date"
                          min={startDate}
                          className={styles.input}
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          disabled={submitting}
                        />
                      </div>
                    )}
                  </div>

                  <label className={styles.checkboxLine}>
                    <input
                      type="checkbox"
                      checked={!hasEndDate}
                      onChange={(e) => {
                        const continuous = e.target.checked
                        setHasEndDate(!continuous)
                        if (!continuous && endDate < startDate) {
                          setEndDate(startDate)
                        }
                      }}
                      disabled={submitting}
                    />
                    Repetir continuamente (sem data para terminar)
                  </label>
                  <span className={styles.hint}>
                    Tarefas diárias não concluídas não acumulam para o dia seguinte na grade.
                  </span>
                </>
              )}
            </div>

            <div className={styles.section}>
              <span className={styles.label}>Alocação de Tempo</span>
              <div className={styles.segmented}>
                <button
                  type="button"
                  className={`${styles.segmentBtn} ${timeMode === 'NONE' ? styles.segmentBtnActive : ''
                    }`}
                  onClick={() => setTimeMode('NONE')}
                  disabled={submitting}
                >
                  Sem duração
                </button>
                <button
                  type="button"
                  className={`${styles.segmentBtn} ${timeMode === 'FLEXIBLE_DURATION' ? styles.segmentBtnActive : ''
                    }`}
                  onClick={() => setTimeMode('FLEXIBLE_DURATION')}
                  disabled={submitting}
                >
                  Duração livre
                </button>
                <button
                  type="button"
                  className={`${styles.segmentBtn} ${timeMode === 'FIXED_WINDOW' ? styles.segmentBtnActive : ''
                    }`}
                  onClick={() => setTimeMode('FIXED_WINDOW')}
                  disabled={submitting}
                >
                  Janela de horário
                </button>
              </div>

              {timeMode === 'FLEXIBLE_DURATION' && (
                <div className={styles.subPanel}>
                  <div className={styles.presetRow}>
                    {DURATION_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={`${styles.presetChip} ${Number(estimatedMinutes) === mins ? styles.presetChipActive : ''
                          }`}
                        onClick={() => setEstimatedMinutes(String(mins))}
                        disabled={submitting}
                      >
                        {formatDuration(mins)}
                      </button>
                    ))}
                  </div>
                  <div className={styles.section}>
                    <label htmlFor="task-est-min" className={styles.label}>
                      Minutos estimados
                    </label>
                    <input
                      id="task-est-min"
                      type="number"
                      min={1}
                      max={1440}
                      className={styles.input}
                      value={estimatedMinutes}
                      onChange={(e) => setEstimatedMinutes(e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                </div>
              )}

              {timeMode === 'FIXED_WINDOW' && (
                <div className={styles.subPanel}>
                  <div className={styles.row2}>
                    <div className={styles.section}>
                      <label htmlFor="task-start-time" className={styles.label}>
                        Início
                      </label>
                      <input
                        id="task-start-time"
                        type="time"
                        className={styles.input}
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        disabled={submitting}
                      />
                    </div>
                    <div className={styles.section}>
                      <label htmlFor="task-end-time" className={styles.label}>
                        Término
                      </label>
                      <input
                        id="task-end-time"
                        type="time"
                        className={styles.input}
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        disabled={submitting}
                      />
                    </div>
                  </div>
                  <span className={`${styles.hint} ${windowMinutes === null ? styles.hintError : ''}`}>
                    {windowMinutes !== null
                      ? `Duração calculada: ${formatDuration(windowMinutes)}`
                      : 'Horário de término precisa ser maior que o início.'}
                  </span>
                </div>
              )}
            </div>

            <div className={styles.section}>
              <label htmlFor="task-description" className={styles.label}>
                Descrição (opcional)
              </label>
              <textarea
                id="task-description"
                className={styles.textarea}
                placeholder="Notas, links ou contexto rápido..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className={styles.section}>
              <span className={styles.label}>Lembretes (notificação Ubuntu)</span>
              <div className={styles.subPanel}>
                <div className={styles.presetRow}>
                  {REMINDER_PRESETS.map((preset) => (
                    <button
                      key={preset.minutes}
                      type="button"
                      className={`${styles.presetChip} ${reminderOffsets.includes(preset.minutes) ? styles.presetChipActive : ''
                        }`}
                      onClick={() => toggleReminderPreset(preset.minutes)}
                      disabled={submitting}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className={styles.inlineInputRow}>
                  <input
                    type="number"
                    min={0}
                    className={styles.input}
                    placeholder="Antecedência customizada em minutos (ex.: 45)"
                    value={customReminder}
                    onChange={(e) => setCustomReminder(e.target.value)}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    className={styles.smallBtn}
                    onClick={handleAddCustomReminder}
                    disabled={submitting || !customReminder.trim()}
                  >
                    + Lembrete
                  </button>
                </div>

                {reminderOffsets.length > 0 && (
                  <div className={styles.tagList}>
                    {reminderOffsets.map((offset) => (
                      <span key={offset} className={styles.tag}>
                        {formatReminderOffset(offset)}
                        <button
                          type="button"
                          aria-label={`Remover lembrete ${offset} minutos`}
                          onClick={() => toggleReminderPreset(offset)}
                          disabled={submitting}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <span className={styles.hint}>
                  Sem janela fixa, o alerta usa 09:00 como referência do dia.
                </span>
              </div>
            </div>

            <div className={styles.section}>
              <span className={styles.label}>Subtarefas ({subtasks.length})</span>
              <div className={styles.subPanel}>
                <div className={styles.inlineInputRow}>
                  <input
                    type="text"
                    maxLength={180}
                    className={styles.input}
                    placeholder="Adicionar passo e pressionar Enter..."
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddDraftSubtask()
                      }
                    }}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    className={styles.smallBtn}
                    onClick={handleAddDraftSubtask}
                    disabled={submitting || !newSubtaskTitle.trim()}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                {subtasks.length > 0 && (
                  <ul className={styles.subtaskList}>
                    {subtasks.map((sub, index) => (
                      <li key={sub.localKey} className={styles.subtaskItem}>
                        <span>{sub.title}</span>
                        <div className={styles.subtaskActions}>
                          <button
                            type="button"
                            className={styles.tinyIconBtn}
                            onClick={() => moveSubtask(index, -1)}
                            disabled={submitting || index === 0}
                            aria-label="Mover para cima"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className={styles.tinyIconBtn}
                            onClick={() => moveSubtask(index, 1)}
                            disabled={submitting || index === subtasks.length - 1}
                            aria-label="Mover para baixo"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className={styles.tinyIconBtn}
                            onClick={() => removeDraftSubtask(sub.localKey)}
                            disabled={submitting}
                            aria-label="Remover subtarefa"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={submitting || categories.length === 0}
            >
              {submitting
                ? 'Salvando...'
                : editingTask
                  ? 'Salvar alterações'
                  : 'Criar tarefa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}