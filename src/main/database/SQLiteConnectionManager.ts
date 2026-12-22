import { mkdirSync } from 'fs'
import { dirname } from 'path'
import Database from 'better-sqlite3'

export class SQLiteConnectionManager {
  private db: Database.Database | null = null

  constructor(private readonly dbPath: string) { }

  getDbPath(): string {
    return this.dbPath
  }

  isConnected(): boolean {
    return this.db !== null && this.db.open
  }

  connect(): Database.Database {
    if (this.db && this.db.open) {
      return this.db
    }

    if (this.dbPath !== ':memory:') {
      mkdirSync(dirname(this.dbPath), { recursive: true })
    }

    const db = new Database(this.dbPath)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    db.pragma('busy_timeout = 5000')

    this.db = db
    return db
  }

  getDatabase(): Database.Database {
    if (!this.db || !this.db.open) {
      throw new Error('SQLite database is not initialized. Call connect() first.')
    }
    return this.db
  }

  close(): void {
    if (this.db && this.db.open) {
      this.db.close()
    }
    this.db = null
  }
}