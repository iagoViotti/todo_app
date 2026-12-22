import type { ReactElement } from 'react'
import { AlertTriangle, Clock, Plus, Repeat, Timer } from 'lucide-react'
import type { CalendarDayBucketDTO } from '@shared/dtos'
import { formatDuration, formatWeekdayShort } from '@renderer/utils/dateUtils'
import styles from './WeekTimeline.module.css'

interface WeekTimelineProps {
  days: CalendarDayBucketDTO[]
  today: string
  selectedDate: string
  disabled?: boolean
  onSelectDate: (isoDate: string) => void
  onNewTaskOnDate: (isoDate: string) => void
}

export function WeekTimeline({
  days,
  today,
  selectedDate,
  disabled = false,
  onSelectDate,
  onNewTaskOnDate
}: WeekTimelineProps): ReactElement {
  return (
    <div className={styles.wrapper}>
      {days.map((bucket) => {
        const isToday = bucket.date === today
        const isSelected = bucket.date === selectedDate
        const dayNum = Number(bucket.date.slice(8, 10))

        const fixedTasks = bucket.tasks.filter((t) => t.timeAllocation.mode === 'FIXED_WINDOW')
        const otherTasks = bucket.tasks.filter((t) => t.timeAllocation.mode !== 'FIXED_WINDOW')

        return (
          <div
            key={bucket.date}
            role="button"
            tabIndex={0}
            className={`${styles.column} ${isSelected ? styles.columnSelected : ''}`}
            onClick={() => onSelectDate(bucket.date)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectDate(bucket.date)
              }
            }}
          >
            <div className={styles.colHeader}>
              <div className={styles.dayMeta}>
                <span className={styles.weekday}>{formatWeekdayShort(bucket.date)}</span>
                <span className={`${styles.dayNumber} ${isToday ? styles.dayNumberToday : ''}`}>
                  {dayNum}
                </span>
              </div>

              <button
                type="button"
                className={styles.addBtn}
                title={`Adicionar tarefa em ${bucket.date}`}
                aria-label={`Adicionar tarefa em ${bucket.date}`}
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectDate(bucket.date)
                  onNewTaskOnDate(bucket.date)
                }}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className={styles.colBody}>
              {bucket.tasks.length === 0 ? (
                <div className={styles.emptyCol}>Livre</div>
              ) : (
                <>
                  {fixedTasks.length > 0 && (
                    <div>
                      <div className={styles.groupLabel}>Janelas</div>
                      <div className={styles.blockList}>
                        {fixedTasks.map((task) => (
                          <div
                            key={task.taskId}
                            className={`${styles.windowBlock} ${task.hasTimeConflict ? styles.windowConflict : ''
                              } ${task.isCompleted ? styles.blockDone : ''}`}
                            style={{ borderLeft: `3px solid ${task.category.colorHex}` }}
                          >
                            <div className={styles.windowTimeRow}>
                              <span>
                                <Clock size={10} style={{ marginRight: 4, verticalAlign: -1 }} />
                                {task.timeAllocation.startTime}–{task.timeAllocation.endTime}
                              </span>
                              {task.hasTimeConflict && (
                                <AlertTriangle size={11} color="var(--status-warning)" />
                              )}
                            </div>
                            <span
                              className={`${styles.blockTitle} ${task.isCompleted ? styles.blockTitleDone : ''
                                }`}
                            >
                              {task.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {otherTasks.length > 0 && (
                    <div>
                      <div className={styles.groupLabel}>Dia / Rotina</div>
                      <div className={styles.blockList}>
                        {otherTasks.map((task) => {
                          const dur = formatDuration(task.timeAllocation.durationMinutes)
                          return (
                            <div
                              key={task.taskId}
                              className={`${styles.flexItem} ${task.isCompleted ? styles.blockDone : ''
                                }`}
                              style={{ borderLeft: `3px solid ${task.category.colorHex}` }}
                            >
                              <span
                                className={`${styles.blockTitle} ${task.isCompleted ? styles.blockTitleDone : ''
                                  }`}
                              >
                                {task.title}
                              </span>
                              {(task.scheduleType === 'DAILY' || dur) && (
                                <div className={styles.flexMeta}>
                                  {task.scheduleType === 'DAILY' && <Repeat size={10} />}
                                  {dur && (
                                    <span>
                                      <Timer size={10} style={{ marginRight: 2, verticalAlign: -1 }} />
                                      {dur}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}