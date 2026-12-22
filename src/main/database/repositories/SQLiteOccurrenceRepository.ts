import Database from 'better-sqlite3'
import { IOccurrenceRepository } from '@core/contracts/IOccurrenceRepository'
import { OccurrenceStatus, TaskOccurrence } from '@core/entities/TaskOccurrence'
import { LocalDate } from '@core/value-objects/LocalDate'

interface OccurrenceRow {
  id: string
  task_id: string
  reference_date: string
  status: OccurrenceStatus
  completed_at: string | null
  created_at: string
  updated_at: string
}

interface OccurrenceSubtaskRow {
  occurrence_id: string
  subtask_id: string
  is_completed: number
}

export class SQLiteOccurrenceRepository implements IOccurrenceRepository {
  constructor(private readonly db: Database.Database) { }

  async findByTaskAndDate(
    taskId: string,
    referenceDate: LocalDate
  ): Promise<TaskOccurrence | null> {
    const row = this.db
      .prepare(
        `SELECT id, task_id, reference_date, status, completed_at, created_at, updated_at
         FROM task_occurrences
         WHERE task_id = ? AND reference_date = ?
         LIMIT 1`
      )
      .get(taskId, referenceDate.toString()) as OccurrenceRow | undefined

    if (!row) return null
    return this.hydrateOccurrences([row])[0] ?? null
  }

  async findByDateRange(startDate: LocalDate, endDate: LocalDate): Promise<TaskOccurrence[]> {
    const rows = this.db
      .prepare(
        `SELECT id, task_id, reference_date, status, completed_at, created_at, updated_at
         FROM task_occurrences
         WHERE reference_date BETWEEN ? AND ?
         ORDER BY reference_date ASC`
      )
      .all(startDate.toString(), endDate.toString()) as OccurrenceRow[]

    return this.hydrateOccurrences(rows)
  }

  async save(occurrence: TaskOccurrence): Promise<void> {
    const saveTransaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO task_occurrences (
             id, task_id, reference_date, status, completed_at, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(task_id, reference_date) DO UPDATE SET
             status = excluded.status,
             completed_at = excluded.completed_at,
             updated_at = excluded.updated_at`
        )
        .run(
          occurrence.id,
          occurrence.taskId,
          occurrence.referenceDate.toString(),
          occurrence.status,
          occurrence.completedAt ? occurrence.completedAt.toISOString() : null,
          occurrence.createdAt.toISOString(),
          occurrence.updatedAt.toISOString()
        )

      const upsertSubtaskState = this.db.prepare(
        `INSERT INTO task_occurrence_subtasks (
           occurrence_id, subtask_id, is_completed, completed_at
         )
         VALUES (?, ?, ?, ?)
         ON CONFLICT(occurrence_id, subtask_id) DO UPDATE SET
           is_completed = excluded.is_completed,
           completed_at = excluded.completed_at`
      )

      for (const [subtaskId, isCompleted] of occurrence.subtaskStates.entries()) {
        upsertSubtaskState.run(
          occurrence.id,
          subtaskId,
          isCompleted ? 1 : 0,
          isCompleted ? occurrence.updatedAt.toISOString() : null
        )
      }
    })

    saveTransaction()
  }

  private hydrateOccurrences(rows: OccurrenceRow[]): TaskOccurrence[] {
    if (rows.length === 0) return []

    const occurrenceIds = rows.map((r) => r.id)
    const placeholders = occurrenceIds.map(() => '?').join(', ')

    const subtaskRows = this.db
      .prepare(
        `SELECT occurrence_id, subtask_id, is_completed
         FROM task_occurrence_subtasks
         WHERE occurrence_id IN (${placeholders})`
      )
      .all(...occurrenceIds) as OccurrenceSubtaskRow[]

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
        referenceDate: LocalDate.fromString(row.reference_date.slice(0, 10)),
        status: row.status,
        completedAt: row.completed_at ? new Date(row.completed_at) : null,
        subtaskStates: statesByOccurrence.get(row.id) ?? new Map(),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      })
    )
  }
}