import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { SQLiteConnectionManager } from './SQLiteConnectionManager'

interface MigrationRow {
  version: string
}

export class SQLiteMigrationRunner {
  constructor(
    private readonly connectionManager: SQLiteConnectionManager,
    private readonly migrationsDir: string
  ) { }

  runPending(): string[] {
    const db = this.connectionManager.getDatabase()

    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `)

    const appliedRows = db
      .prepare('SELECT version FROM schema_migrations')
      .all() as MigrationRow[]
    const applied = new Set(appliedRows.map((r) => r.version))

    const files = readdirSync(this.migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b))

    const insertMigration = db.prepare('INSERT INTO schema_migrations (version) VALUES (?)')
    const executedNow: string[] = []

    for (const file of files) {
      if (applied.has(file)) continue

      const sqlContent = readFileSync(join(this.migrationsDir, file), 'utf-8')
      const applyTransaction = db.transaction(() => {
        db.exec(sqlContent)
        insertMigration.run(file)
      })

      applyTransaction()
      applied.add(file)
      executedNow.push(file)
    }

    return executedNow
  }
}