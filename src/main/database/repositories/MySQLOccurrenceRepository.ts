import { Pool, RowDataPacket } from 'mysql2/promise'
import { IOccurrenceRepository } from '@core/contracts/IOccurrenceRepository'
import { OccurrenceStatus, TaskOccurrence } from '@core/entities/TaskOccurrence'
import { LocalDate } from '@core/value-objects/LocalDate'

interface OccurrenceRow extends RowDataPacket {
  id: string
  task_id: string
  reference_date: string | Date
  status: OccurrenceStatus
  completed_at: Date | null
  created_at: Date
  updated_at: Date
}

interface OccurrenceSubtaskRow extends RowDataPacket {
  occurrence_id: string
  subtask_id: string
  is_completed: number
}

function toLocalDate(raw: string | Date): LocalDate {
  if (typeof raw === 'string') {
    return LocalDate.fromString(raw.slice(0, 10))
  }
  const y = raw.getFullYear()
  const m = String(raw.getMonth() + 1).padStart(2, '0')
  const d = String(raw.getDate()).padStart(2, '0')
  return LocalDate.fromString(`${y}-${m}-${d}`)
}

export class MySQLOccurrenceRepository implements IOccurrenceRepository {
  constructor(private readonly pool: Pool) { }

  async findByTaskAndDate(
    taskId: string,
    referenceDate: LocalDate
  ): Promise<TaskOccurrence | null> {
    const [rows] = await this.pool.query<OccurrenceRow[]>(
      `SELECT id, task_id, reference_date, status, completed_at, created_at, updated_at
       FROM task_occurrences
       WHERE task_id = ? AND reference_date = ?
       LIMIT 1`,
      [taskId, referenceDate.toString()]
    )

    if (rows.length === 0) return null
    const hydrated = await this.hydrateOccurrences(rows)
    return hydrated[0] ?? null
  }

  async findByDateRange(startDate: LocalDate, endDate: LocalDate): Promise<TaskOccurrence[]> {
    const [rows] = await this.pool.query<OccurrenceRow[]>(
      `SELECT id, task_id, reference_date, status, completed_at, created_at, updated_at
       FROM task_occurrences
       WHERE reference_date BETWEEN ? AND ?
       ORDER BY reference_date ASC`,
      [startDate.toString(), endDate.toString()]
    )

    return this.hydrateOccurrences(rows)
  }

  async save(occurrence: TaskOccurrence): Promise<void> {
    const connection = await this.pool.getConnection()

    try {
      await connection.beginTransaction()

      await connection.execute(
        `INSERT INTO task_occurrences (
           id, task_id, reference_date, status, completed_at, created_at, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status),
           completed_at = VALUES(completed_at),
           updated_at = VALUES(updated_at)`,
        [
          occurrence.id,
          occurrence.taskId,
          occurrence.referenceDate.toString(),
          occurrence.status,
          occurrence.completedAt,
          occurrence.createdAt,
          occurrence.updatedAt
        ]
      )

      for (const [subtaskId, isCompleted] of occurrence.subtaskStates.entries()) {
        await connection.execute(
          `INSERT INTO task_occurrence_subtasks (
             occurrence_id, subtask_id, is_completed, completed_at
           )
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             is_completed = VALUES(is_completed),
             completed_at = VALUES(completed_at)`,
          [
            occurrence.id,
            subtaskId,
            isCompleted ? 1 : 0,
            isCompleted ? occurrence.updatedAt : null
          ]
        )
      }

      await connection.commit()
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  }

  private async hydrateOccurrences(rows: OccurrenceRow[]): Promise<TaskOccurrence[]> {
    if (rows.length === 0) return []

    const occurrenceIds = rows.map((r) => r.id)
    const placeholders = occurrenceIds.map(() => '?').join(', ')

    const [subtaskRows] = await this.pool.query<OccurrenceSubtaskRow[]>(
      `SELECT occurrence_id, subtask_id, is_completed
       FROM task_occurrence_subtasks
       WHERE occurrence_id IN (${placeholders})`,
      occurrenceIds
    )

    const statesByOccurrence = new Map<string, Map<string, boolean>>()
    for (const row of subtaskRows) {
      let stateMap = statesByOccurrence.get(row.occurrence_id)
      if (!stateMap) {
        stateMap = new Map<string, boolean>()
        statesByOccurrence.set(row.occurrence_id, stateMap)
      }
      stateMap.set(row.subtask_id, row.is_completed === 1)
    }

    return rows.map((row) =>
      TaskOccurrence.reconstitute({
        id: row.id,
        taskId: row.task_id,
        referenceDate: toLocalDate(row.reference_date),
        status: row.status,
        completedAt: row.completed_at ? new Date(row.completed_at) : null,
        subtaskStates: statesByOccurrence.get(row.id) ?? new Map(),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      })
    )
  }
}