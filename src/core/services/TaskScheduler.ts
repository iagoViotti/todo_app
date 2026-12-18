import { INotifier } from '../contracts/INotifier'
import { IOccurrenceRepository } from '../contracts/IOccurrenceRepository'
import { ITaskRepository } from '../contracts/ITaskRepository'
import { LocalDate } from '../value-objects/LocalDate'

function toLocalDate(date: Date): LocalDate {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return LocalDate.fromString(`${y}-${m}-${d}`)
}

function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'Agora'
  if (offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440
    return days === 1 ? 'Em 1 dia' : `Em ${days} dias`
  }
  if (offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60
    return hours === 1 ? 'Em 1 hora' : `Em ${hours} horas`
  }
  return `Em ${offsetMinutes} min`
}

export class TaskScheduler {
  constructor(
    private readonly taskRepo: ITaskRepository,
    private readonly occurrenceRepo: IOccurrenceRepository,
    private readonly notifier: INotifier
  ) { }

  async checkAndDispatchDueReminders(now: Date = new Date()): Promise<number> {
    const today = toLocalDate(now)
    const activeTasks = await this.taskRepo.findAllActive()
    let dispatchedCount = 0

    for (const task of activeTasks) {
      if (task.reminders.length === 0) continue

      const targetDate = task.schedule.getNextTriggerDate(today)
      if (!targetDate) continue

      const occurrence = await this.occurrenceRepo.findByTaskAndDate(task.id, targetDate)
      if (occurrence?.isCompleted()) continue

      let taskUpdated = false

      for (const reminder of task.reminders) {
        if (reminder.shouldNotify(now, targetDate, task.timeAllocation.startTime)) {
          const timeHint = task.timeAllocation.startTime
            ? ` às ${task.timeAllocation.startTime}`
            : ''
          const offsetLabel = formatOffsetLabel(reminder.offsetMinutes)

          this.notifier.notify({
            title: `Lembrete: ${task.title}`,
            body: `${offsetLabel} (${targetDate.toString()}${timeHint})`,
            metadata: {
              taskId: task.id,
              reminderId: reminder.id,
              referenceDate: targetDate.toString()
            }
          })

          reminder.markAsNotified(now)
          taskUpdated = true
          dispatchedCount++
        }
      }

      if (taskUpdated) {
        await this.taskRepo.save(task)
      }
    }

    return dispatchedCount
  }
}