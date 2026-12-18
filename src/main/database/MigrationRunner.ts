import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import mysql, { RowDataPacket } from 'mysql2/promise'
import { MySQLConnectionManager } from './MySQLConnectionManager'

interface MigrationRow extends RowDataPacket {
  version: string
}

interface TableExistsRow extends RowDataPacket {
  total: number
}

export class MigrationRunner {
  constructor(
    private readonly connectionManager: MySQLConnectionManager,
    private readonly migrationsDir: string
  ) { }

  async runPending(): Promise<string[]> {
    const pool = this.connectionManager.getPool()

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(50) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `)

    const [appliedRows] = await pool.query<MigrationRow[]>(
      'SELECT version FROM schema_migrations'
    )
    const applied = new Set(appliedRows.map((row) => row.version))

    const files = (await readdir(this.migrationsDir))
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b))

    const executedNow: string[] = []

    for (const file of files) {
      if (applied.has(file)) continue

      // Se o Docker initdb.d ja criou o schema inicial, apenas registra a baseline
      if (file === '001_initial_schema.sql' && (await this.coreTablesAlreadyExist())) {
        await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file])
        applied.add(file)
        continue
      }

      const sqlPath = join(this.migrationsDir, file)
      const sqlContent = await readFile(sqlPath, 'utf-8')
      await this.executeMultiStatementSql(sqlContent)

      await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file])
      applied.add(file)
      executedNow.push(file)
    }

    return executedNow
  }

  private async coreTablesAlreadyExist(): Promise<boolean> {
    const pool = this.connectionManager.getPool()
    const { database } = this.connectionManager.getConfig()

    const [rows] = await pool.query<TableExistsRow[]>(
      `SELECT COUNT(*) AS total
       FROM information_schema.tables
       WHERE table_schema = ? AND table_name = 'categories'`,
      [database]
    )

    return (rows[0]?.total ?? 0) > 0
  }

  private async executeMultiStatementSql(sqlContent: string): Promise<void> {
    const config = this.connectionManager.getConfig()
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      multipleStatements: true,
      allowPublicKeyRetrieval: true
    })

    try {
      await connection.query(sqlContent)
    } finally {
      await connection.end()
    }
  }
}