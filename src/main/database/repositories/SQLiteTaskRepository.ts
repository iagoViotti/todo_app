import Database from 'better-sqlite3'
import { ITaskRepository } from '@core/contracts/ITaskRepository'
import { Reminder } from '@core/entities/Reminder'
import { Subtask } from '@core/entities/Subtask'
import { Task } from '@core/entities/Task'
import { ScheduleType } from '@core/strategies/IScheduleStrategy'
import { ScheduleStrategyFactory } from '@core/strategies/ScheduleStrategyFactory'
import { SingleDateSchedule } from '@core/strategies/SingleDateSchedule'
import { TimeAllocation, TimeAllocationMode } from '@core/value-objects/TimeAllocation'

interface TaskRow {
  id: string
  category_id: string
  title: string
  description: string | null
  time_mode: TimeAllocationMode
  estimated_minutes: number | null
  start_time: string | null
  end_time: string | null
  schedule_type: ScheduleType
  schedule_config: string
  is_archived: number
  created_at: string
  updated_at: string
}

interface SubtaskRow {
  id: string
  task_id: string
  title: string
  position: number
  created_at: string
}

interface ReminderRow {
  id: string
  task_id: string
  offset_minutes: number
  last_notified_at: string | null
  created_at: string
}

export class SQLiteTaskRepository implements ITaskRepository {
  constructor(private readonly db: Database.Database) { }

  async save(task: Task): Promise<void> {
    const dueDate =
      task.schedule instanceof SingleDateSchedule ? task.schedule.dueDate.toString() : null

    const saveTransaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO tasks (
             id, category_id, title, description,
             time_mode, estimated_minutes, start_time, end_time,
             schedule_type, schedule_config, due_date, is_archived, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             category_id = excluded.category_id,
             title = excluded.title,
             description = excluded.description,
             time_mode = excluded.time_mode,
             estimated_minutes = excluded.estimated_minutes,
             start_time = excluded.start_time,
             end_time = excluded.end_time,
             schedule_type = excluded.schedule_type,
             schedule_config = excluded.schedule_config,
             due_date = excluded.due_date,
             is_archived = excluded.is_archived,
             updated_at = excluded.updated_at`
        )
        .run(
          task.id,
          task.categoryId,
          task.title,
          task.description,
          task.timeAllocation.mode,
          task.timeAllocation.estimatedMinutes,
          task.timeAllocation.startTime,
          task.timeAllocation.endTime,
          task.schedule.type,
          JSON.stringify(task.schedule.serializeConfig()),
          dueDate,
          task.isArchived ? 1 : 0,
          task.createdAt.toISOString(),
          task.updatedAt.toISOString()
        )

      this.syncSubtasks(task)
      this.syncReminders(task)
    })

    saveTransaction()
  }

  async findById(id: string): Promise<Task | null> {
    const row = this.db
      .prepare(
        `SELECT id, category_id, title, description,
                time_mode, estimated_minutes, start_time, end_time,
                schedule_type, schedule_config, is_archived, created_at, updated_at
         FROM tasks
         WHERE id = ?
         LIMIT 1`
      )
      .get(id) as TaskRow | undefined

    if (!row) return null
    return this.hydrateTasks([row])[0] ?? null
  }

  async findAllActive(): Promise<Task[]> {
    const rows = this.db
      .prepare(
        `SELECT id, category_id, title, description,
                time_mode, estimated_minutes, start_time, end_time,
                schedule_type, schedule_config, is_archived, created_at, updated_at
         FROM tasks
         WHERE is_archived = 0
         ORDER BY created_at ASC`
      )
      .all() as TaskRow[]

    return this.hydrateTasks(rows)
  }

  async findByCategory(categoryId: string): Promise<Task[]> {
    const rows = this.db
      .prepare(
        `SELECT id, category_id, title, description,
                time_mode, estimated_minutes, start_time, end_time,
                schedule_type, schedule_config, is_archived, created_at, updated_at
         FROM tasks
         WHERE category_id = ?
         ORDER BY created_at ASC`
      )
      .all(categoryId) as TaskRow[]

    return this.hydrateTasks(rows)
  }

  async delete(id: string): Promise<void> {
    this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id)
  }

  private syncSubtasks(task: Task): void {
    const subtasks = task.subtasks

    if (subtasks.length === 0) {
      this.db.prepare('DELETE FROM subtasks WHERE task_id = ?').run(task.id)
      return
    }

    const keepIds = subtasks.map((s) => s.id)
    const placeholders = keepIds.map(() => '?').join(', ')

    this.db
      .prepare(`DELETE FROM subtasks WHERE task_id = ? AND id NOT IN (${placeholders})`)
      .run(task.id, ...keepIds)

    const upsert = this.db.prepare(
      `INSERT INTO subtasks (id, task_id, title, position, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         position = excluded.position`
    )

    for (const subtask of subtasks) {
      upsert.run(
        subtask.id,
        task.id,
        subtask.title,
        subtask.position,
        subtask.createdAt.toISOString()
      )
    }
  }

  private syncReminders(task: Task): void {
    const reminders = task.reminders

    if (reminders.length === 0) {
      this.db.prepare('DELETE FROM reminders WHERE task_id = ?').run(task.id)
      return
    }

    const keepIds = reminders.map((r) => r.id)
    const placeholders = keepIds.map(() => '?').join(', ')

    this.db
      .prepare(`DELETE FROM reminders WHERE task_id = ? AND id NOT IN (${placeholders})`)
      .run(task.id, ...keepIds)

    const upsert = this.db.prepare(
      `INSERT INTO reminders (id, task_id, offset_minutes, last_notified_at, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         offset_minutes = excluded.offset_minutes,
         last_notified_at = excluded.last_notified_at`
    )

    for (const reminder of reminders) {
      upsert.run(
        reminder.id,
        task.id,
        reminder.offsetMinutes,
        reminder.lastNotifiedAt ? reminder.lastNotifiedAt.toISOString() : null,
        reminder.createdAt.toISOString()
      )
    }
  }

  private hydrateTasks(taskRows: TaskRow[]): Task[] {
    if (taskRows.length === 0) return []

    const taskIds = taskRows.map((r) => r.id)
    const placeholders = taskIds.map(() => '?').join(', ')

    const subtaskRows = this.db
      .prepare(
        `SELECT id, task_id, title, position, created_at
         FROM subtasks
         WHERE task_id IN (${placeholders})
         ORDER BY position ASC`
      )
      .all(...taskIds) as SubtaskRow[]

    const reminderRows = this.db
      .prepare(
        `SELECT id, task_id, offset_minutes, last_notified_at, created_at
         FROM reminders
         WHERE task_id IN (${placeholders})
         ORDER BY offset_minutes DESC`
      )
      .all(...taskIds) as ReminderRow[]

    const subtasksByTask = new Map<string, Subtask[]>()
    for (const row of subtaskRows) {
      const list = subtasksByTask.get(row.task_id) ?? []
      list.push(
        Subtask.reconstitute({
          id: row.id,
          taskId: row.task_id,
          title: row.title,
          position: row.position,
          createdAt: new Date(row.created_at)
        })
      )
      subtasksByTask.set(row.task_id, list)
    }

    const remindersByTask = new Map<string, Reminder[]>()
    for (const row of reminderRows) {
      const list = remindersByTask.get(row.task_id) ?? []
      list.push(
        Reminder.reconstitute({
          id: row.id,
          taskId: row.task_id,
          offsetMinutes: row.offset_minutes,
          lastNotifiedAt: row.last_notified_at ? new Date(row.last_notified_at) : null,
          createdAt: new Date(row.created_at)
        })
      )
      remindersByTask.set(row.task_id, list)
    }

    return taskRows.map((row) => {
      const timeAllocation = this.hydrateTimeAllocation(row)
      const schedule = ScheduleStrategyFactory.create(
        row.schedule_type,
        JSON.parse(row.schedule_config) as Record<string, unknown>
      )

      return Task.reconstitute({
        id: row.id,
        categoryId: row.category_id,
        title: row.title,
        description: row.description,
        timeAllocation,
        schedule,
        subtasks: subtasksByTask.get(row.id) ?? [],
        reminders: remindersByTask.get(row.id) ?? [],
        isArchived: row.is_archived === 1,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      })
    })
  }

  private hydrateTimeAllocation(row: TaskRow): TimeAllocation {
    if (row.time_mode === 'FLEXIBLE_DURATION' && row.estimated_minutes !== null) {
      return TimeAllocation.flexibleDuration(row.estimated_minutes)
    }
    if (row.time_mode === 'FIXED_WINDOW' && row.start_time && row.end_time) {
      return TimeAllocation.fixedWindow(row.start_time.slice(0, 5), row.end_time.slice(0, 5))
    }
    return TimeAllocation.none()
  }
}