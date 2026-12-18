import mysql, { Pool, PoolOptions } from 'mysql2/promise'

export interface MySQLConfig {
  host: string
  port: number
  database: string
  user: string
  password: string
}

export interface RetryOptions {
  maxAttempts?: number
  initialDelayMs?: number
  maxDelayMs?: number
}

export class MySQLConnectionManager {
  private pool: Pool | null = null
  private connected = false

  constructor(private readonly config: MySQLConfig) { }

  static fromEnv(): MySQLConnectionManager {
    return new MySQLConnectionManager({
      host: process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 3306),
      database: process.env.DB_NAME ?? 'personal_todo_mvp',
      user: process.env.DB_USER ?? 'todo_user',
      password: process.env.DB_PASSWORD ?? 'todo_password'
    })
  }

  getConfig(): Readonly<MySQLConfig> {
    return { ...this.config }
  }

  isConnected(): boolean {
    return this.connected
  }

  getPool(): Pool {
    if (!this.pool) {
      throw new Error('MySQL pool is not initialized. Call connectWithRetry() first.')
    }
    return this.pool
  }

  async connectWithRetry(options: RetryOptions = {}): Promise<Pool> {
    const maxAttempts = options.maxAttempts ?? 10
    const initialDelayMs = options.initialDelayMs ?? 1500
    const maxDelayMs = options.maxDelayMs ?? 8000

    if (!this.pool) {
      const poolOptions: PoolOptions = {
        host: this.config.host,
        port: this.config.port,
        database: this.config.database,
        user: this.config.user,
        password: this.config.password,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        dateStrings: ['DATE'],
        allowPublicKeyRetrieval: true
      }
      this.pool = mysql.createPool(poolOptions)
    }

    let lastError: unknown

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const connection = await this.pool.getConnection()
        await connection.ping()
        connection.release()
        this.connected = true
        return this.pool
      } catch (error) {
        lastError = error
        this.connected = false

        if (attempt === maxAttempts) {
          break
        }

        const delayMs = Math.min(initialDelayMs * Math.pow(1.5, attempt - 1), maxDelayMs)
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }
    }

    throw new Error(
      `Failed to connect to MySQL at ${this.config.host}:${this.config.port}/${this.config.database} after ${maxAttempts} attempts: ${lastError instanceof Error ? lastError.message : String(lastError)
      }`
    )
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) return false
    try {
      const connection = await this.pool.getConnection()
      await connection.ping()
      connection.release()
      this.connected = true
      return true
    } catch {
      this.connected = false
      return false
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end()
      this.pool = null
      this.connected = false
    }
  }
}