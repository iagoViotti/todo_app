import { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise'
import { ITaskRepository } from '@core/contracts/ITaskRepository'
import { Reminder } from '@core/entities/Reminder'
import { Subtask } from '@core/entities/Subtask'
import { Task } from '@core/entities/Task'
import { ScheduleType } from '@core/strategies/IScheduleStrategy'
import { ScheduleStrategyFactory } from '@core/strategies/ScheduleStrategyFactory'
import { TimeAllocation, TimeAllocationMode } from '@core/value-objects/TimeAllocation'

interface TaskRow extends RowDataPacket {
  id: string
  category_id: string
  title: string
  description: string | null
  time_mode: TimeAllocationMode
  estimated_minutes: number | null
  start_time: string | null
  end_time: string | null
  schedule_type: ScheduleType
  schedule_config: string | Record<string, unknown>
  is_archived: number
  created_at: Date
  updated_at: Date
}

interface SubtaskRow extends RowDataPacket {
  id: string
  task_id: string
  title: string
  position: number
  created_at: Date
}

interface ReminderRow extends RowDataPacket {
  id: string
  task_id: string
  offset_minutes: number
  last_notified_at: Date | null
  created_at: Date
}

function normalizeTimeToHHmm(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 5)
}

function parseScheduleConfig(raw: string | Record<string, unknown>): Record<string, unknown> {
  if (typeof raw === 'string') {
    return JSON.parse(raw) as Record<string, unknown>
  }
  return raw
}

export class MySQLTaskRepository implements ITaskRepository {
  constructor(private readonly pool: Pool) { }

  async save(task: Task): Promise<void> {
    const connection = await this.pool.getConnection()

    try {
      await connection.beginTransaction()

      await connection.execute(
        `INSERT INTO tasks (
           id, category_id, title, description,
           time_mode, estimated_minutes, start_time, end_time,
           schedule_type, schedule_config, is_archived, created_at, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           category_id = VALUES(category_id),
           title = VALUES(title),
           description = VALUES(description),
           time_mode = VALUES(time_mode),
           estimated_minutes = VALUES(estimated_minutes),
           start_time = VALUES(start_time),
           end_time = VALUES(end_time),
           schedule_type = VALUES(schedule_type),
           schedule_config = VALUES(schedule_config),
           is_archived = VALUES(is_archived),
           updated_at = VALUES(updated_at)`,
        [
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
          task.isArchived ? 1 : 0,
          task.createdAt,
          task.updatedAt
        ]
      )

      await this.syncSubtasks(connection, task)
      await this.syncReminders(connection, task)

      await connection.commit()
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  }

  async findById(id: string): Promise<Task | null> {
    const [rows] = await this.pool.query<TaskRow[]>(
      `SELECT id, category_id, title, description,
              time_mode, estimated_minutes, start_time, end_time,
              schedule_type, schedule_config, is_archived, created_at, updated_at
       FROM tasks
       WHERE id = ?
       LIMIT 1`,
      [id]
    )

    if (rows.length === 0) return null
    const hydrated = await this.hydrateTasks(rows)
    return hydrated[0] ?? null
  }

  async findAllActive(): Promise<Task[]> {
    const [rows] = await this.pool.query<TaskRow[]>(
      `SELECT id, category_id, title, description,
              time_mode, estimated_minutes, start_time, end_time,
              schedule_type, schedule_config, is_archived, created_at, updated_at
       FROM tasks
       WHERE is_archived = 0
       ORDER BY created_at ASC`
    )
    return this.hydrateTasks(rows)
  }

  async findByCategory(categoryId: string): Promise<Task[]> {
    const [rows] = await this.pool.query<TaskRow[]>(
      `SELECT id, category_id, title, description,
              time_mode, estimated_minutes, start_time, end_time,
              schedule_type, schedule_config, is_archived, created_at, updated_at
       FROM tasks
       WHERE category_id = ?
       ORDER BY created_at ASC`,
      [categoryId]
    )
    return this.hydrateTasks(rows)
  }

  async delete(id: string): Promise<void> {
    await this.pool.execute('DELETE FROM tasks WHERE id = ?', [id])
  }

  private async syncSubtasks(connection: PoolConnection, task: Task): Promise<void> {
    const subtasks = task.subtasks

    if (subtasks.length === 0) {
      await connection.execute('DELETE FROM subtasks WHERE task_id = ?', [task.id])
      return
    }

    const keepIds = subtasks.map((s) => s.id)
    const placeholders = keepIds.map(() => '?').join(', ')

    await connection.execute(
      `DELETE FROM subtasks WHERE task_id = ? AND id NOT IN (${placeholders})`,
      [task.id, ...keepIds]
    )

    for (const subtask of subtasks) {
      await connection.execute(
        `INSERT INTO subtasks (id, task_id, title, position, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           position = VALUES(position)`,
        [subtask.id, task.id, subtask.title, subtask.position, subtask.createdAt]
      )
    }
  }

  private async syncReminders(connection: PoolConnection, task: Task): Promise<void> {
    const reminders = task.reminders

    if (reminders.length === 0) {
      await connection.execute('DELETE FROM reminders WHERE task_id = ?', [task.id])
      return
    }

    const keepIds = reminders.map((r) => r.id)
    const placeholders = keepIds.map(() => '?').join(', ')

    await connection.execute(
      `DELETE FROM reminders WHERE task_id = ? AND id NOT IN (${placeholders})`,
      [task.id, ...keepIds]
    )

    for (const reminder of reminders) {
      await connection.execute(
        `INSERT INTO reminders (id, task_id, offset_minutes, last_notified_at, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           offset_minutes = VALUES(offset_minutes),
           last_notified_at = VALUES(last_notified_at)`,
        [
          reminder.id,
          task.id,
          reminder.offsetMinutes,
          reminder.lastNotifiedAt,
          reminder.createdAt
        ]
      )
    }
  }

  private async hydrateTasks(taskRows: TaskRow[]): Promise<Task[]> {
    if (taskRows.length === 0) return []

    const taskIds = taskRows.map((row) => row.id)
    const placeholders = taskIds.map(() => '?').join(', ')

    const [subtaskRows] = await this.pool.query<SubtaskRow[]>(
      `SELECT id, task_id, title, position, created_at
       FROM subtasks
       WHERE task_id IN (${placeholders})
       ORDER BY position ASC`,
      taskIds
    )

    const [reminderRows] = await this.pool.query<ReminderRow[]>(
      `SELECT id, task_id, offset_minutes, last_notified_at, created_at
       FROM reminders
       WHERE task_id IN (${placeholders})
       ORDER BY offset_minutes DESC`,
      taskIds
    )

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
        parseScheduleConfig(row.schedule_config)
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
    if (row.time_mode === 'FIXED_WINDOW') {
      const start = normalizeTimeToHHmm(row.start_time)
      const end = normalizeTimeToHHmm(row.end_time)
      if (start && end) {
        return TimeAllocation.fixedWindow(start, end)
      }
    }
    return TimeAllocation.none()
  }
}