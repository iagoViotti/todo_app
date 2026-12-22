import type { ReactElement } from 'react'
import { Plus, Repeat } from 'lucide-react'
import type { CalendarDayBucketDTO } from '@shared/dtos'
import { isDateInSameMonth } from '@renderer/utils/dateUtils'
import styles from './MonthGrid.module.css'

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MAX_VISIBLE_PILLS = 3

interface MonthGridProps {
  days: CalendarDayBucketDTO[]
  anchorDate: string
  today: string
  selectedDate: string
  disabled?: boolean
  onSelectDate: (isoDate: string) => void
  onNewTaskOnDate: (isoDate: string) => void
}

export function MonthGrid({
  days,
  anchorDate,
  today,
  selectedDate,
  disabled = false,
  onSelectDate,
  onNewTaskOnDate
}: MonthGridProps): ReactElement {
  return (
    <div className={styles.gridWrapper}>
      <div className={styles.weekdays}>
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className={styles.weekdayCell}>
            {label}
          </div>
        ))}
      </div>

      <div className={styles.daysGrid}>
        {days.map((bucket) => {
          const inCurrentMonth = isDateInSameMonth(bucket.date, anchorDate)
          const isToday = bucket.date === today
          const isSelected = bucket.date === selectedDate
          const dayNum = Number(bucket.date.slice(8, 10))

          const singleDateTasks = bucket.tasks.filter((t) => t.scheduleType === 'SINGLE_DATE')
          const visiblePills = singleDateTasks.slice(0, MAX_VISIBLE_PILLS)
          const overflowCount = singleDateTasks.length - visiblePills.length

          const cellClasses = [
            styles.dayCell,
            !inCurrentMonth ? styles.dayCellOutside : '',
            isSelected ? styles.dayCellSelected : ''
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <div
              key={bucket.date}
              role="button"
              tabIndex={0}
              className={cellClasses}
              onClick={() => onSelectDate(bucket.date)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectDate(bucket.date)
                }
              }}
            >
              <div className={styles.dayHeader}>
                <span className={`${styles.dayNumber} ${isToday ? styles.dayNumberToday : ''}`}>
                  {dayNum}
                </span>

                <button
                  type="button"
                  className={styles.quickAddBtn}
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

              <div className={styles.pills}>
                {visiblePills.map((task) => (
                  <div
                    key={task.taskId}
                    className={`${styles.pill} ${task.isCompleted ? styles.pillDone : ''}`}
                    style={{ borderLeft: `3px solid ${task.category.colorHex}` }}
                    title={task.title}
                  >
                    {task.timeAllocation.startTime && (
                      <span className={styles.pillTime}>{task.timeAllocation.startTime}</span>
                    )}
                    <span className={styles.pillTitle}>{task.title}</span>
                  </div>
                ))}

                {overflowCount > 0 && (
                  <span className={styles.moreLabel}>+{overflowCount} mais</span>
                )}
              </div>

              {(bucket.dailyCount > 0 || bucket.totalCount > 0) && (
                <div className={styles.dayFooter}>
                  {bucket.dailyCount > 0 ? (
                    <span className={styles.dailyBadge} title="Tarefas recorrentes diárias">
                      <Repeat size={10} />
                      {bucket.dailyCount}
                    </span>
                  ) : (
                    <span />
                  )}

                  {bucket.totalCount > 0 && (
                    <span className={styles.progressMini}>
                      {bucket.completedCount}/{bucket.totalCount}
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}