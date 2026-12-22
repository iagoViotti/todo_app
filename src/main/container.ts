import { app } from 'electron'
import { join, resolve } from 'path'
import { IAutostartService } from '@core/contracts/IAutostartService'
import { INotifier, NotificationPayload } from '@core/contracts/INotifier'
import { TaskScheduler } from '@core/services/TaskScheduler'
import { CreateCategory } from '@core/use-cases/categories/CreateCategory'
import { DeleteCategory } from '@core/use-cases/categories/DeleteCategory'
import { ListCategories } from '@core/use-cases/categories/ListCategories'
import { UpdateCategory } from '@core/use-cases/categories/UpdateCategory'
import { ToggleOccurrenceStatus } from '@core/use-cases/occurrences/ToggleOccurrenceStatus'
import { ToggleOccurrenceSubtask } from '@core/use-cases/occurrences/ToggleOccurrenceSubtask'
import { ArchiveTask } from '@core/use-cases/tasks/ArchiveTask'
import { CreateTask } from '@core/use-cases/tasks/CreateTask'
import { DeleteTask } from '@core/use-cases/tasks/DeleteTask'
import {
  AddSubtask,
  RemoveSubtask,
  ReorderSubtasks
} from '@core/use-cases/tasks/SubtaskUseCases'
import { UpdateTask } from '@core/use-cases/tasks/UpdateTask'
import { GetCalendarRange } from '@core/use-cases/views/GetCalendarRange'
import { GetTodayAgenda } from '@core/use-cases/views/GetTodayAgenda'
import { DbConnectionState, SystemStatusDTO } from '@shared/dtos'
import { SQLiteConnectionManager } from './database/SQLiteConnectionManager'
import { SQLiteMigrationRunner } from './database/SQLiteMigrationRunner'
import { SQLiteCategoryRepository } from './database/repositories/SQLiteCategoryRepository'
import { SQLiteOccurrenceRepository } from './database/repositories/SQLiteOccurrenceRepository'
import { SQLiteTaskRepository } from './database/repositories/SQLiteTaskRepository'
import { ElectronNotifier } from './system/ElectronNotifier'
import { UbuntuAutostartService } from './system/UbuntuAutostartService'

export class DatabaseOfflineError extends Error {
  constructor(message = 'Banco de dados SQLite indisponível no momento.') {
    super(message)
    this.name = 'DatabaseOfflineError'
  }
}

export interface UseCaseRegistry {
  createCategory: CreateCategory
  updateCategory: UpdateCategory
  deleteCategory: DeleteCategory
  listCategories: ListCategories
  createTask: CreateTask
  updateTask: UpdateTask
  archiveTask: ArchiveTask
  deleteTask: DeleteTask
  addSubtask: AddSubtask
  removeSubtask: RemoveSubtask
  reorderSubtasks: ReorderSubtasks
  toggleOccurrenceStatus: ToggleOccurrenceStatus
  toggleOccurrenceSubtask: ToggleOccurrenceSubtask
  getTodayAgenda: GetTodayAgenda
  getCalendarRange: GetCalendarRange
}

const DEFAULT_CATEGORIES = [
  { name: 'Trabalho', colorHex: '#3B82F6', icon: 'briefcase' },
  { name: 'Vida Pessoal', colorHex: '#10B981', icon: 'user' },
  { name: 'Estudos', colorHex: '#8B5CF6', icon: 'book-open' },
  { name: 'Lazer', colorHex: '#F59E0B', icon: 'sparkles' }
]

export class AppContainer {
  private readonly connectionManager: SQLiteConnectionManager
  private readonly autostartService: IAutostartService
  private readonly notifier: INotifier
  private readonly migrationsDir: string

  private useCases: UseCaseRegistry | null = null
  private scheduler: TaskScheduler | null = null
  private schedulerTimer: NodeJS.Timeout | null = null

  private dbState: DbConnectionState = 'connecting'
  private dbError: string | null = null
  private onStatusChange?: (status: SystemStatusDTO) => void

  constructor(options: {
    onNotificationClick?: (payload: NotificationPayload) => void
    onStatusChange?: (status: SystemStatusDTO) => void
  }) {
    const dbPath =
      process.env.SQLITE_DB_PATH ?? join(app.getPath('userData'), 'personal-todo.db')

    this.connectionManager = new SQLiteConnectionManager(dbPath)
    this.notifier = new ElectronNotifier(options.onNotificationClick)
    this.autostartService = new UbuntuAutostartService({
      execPath: process.env.APPIMAGE ?? process.execPath,
      startHidden: true
    })
    this.migrationsDir = app.isPackaged
      ? join(process.resourcesPath, 'migrations')
      : resolve(process.cwd(), 'src/main/database/migrations/sqlite')
    this.onStatusChange = options.onStatusChange
  }

  getUseCases(): UseCaseRegistry {
    if (!this.useCases || this.dbState !== 'online') {
      throw new DatabaseOfflineError(this.dbError ?? undefined)
    }
    return this.useCases
  }

  async getSystemStatus(): Promise<SystemStatusDTO> {
    const autostartEnabled = await this.autostartService.isEnabled()
    return {
      dbState: this.dbState,
      dbError: this.dbError,
      autostartEnabled
    }
  }

  async setAutostart(enabled: boolean): Promise<boolean> {
    if (enabled) {
      await this.autostartService.enable()
    } else {
      await this.autostartService.disable()
    }
    const status = await this.getSystemStatus()
    this.onStatusChange?.(status)
    return status.autostartEnabled
  }

  async initializeDatabase(): Promise<SystemStatusDTO> {
    this.dbState = 'connecting'
    this.dbError = null
    this.onStatusChange?.(await this.getSystemStatus())

    try {
      const db = this.connectionManager.connect()

      const runner = new SQLiteMigrationRunner(this.connectionManager, this.migrationsDir)
      runner.runPending()

      const categoryRepo = new SQLiteCategoryRepository(db)
      const taskRepo = new SQLiteTaskRepository(db)
      const occurrenceRepo = new SQLiteOccurrenceRepository(db)

      this.useCases = {
        createCategory: new CreateCategory(categoryRepo),
        updateCategory: new UpdateCategory(categoryRepo),
        deleteCategory: new DeleteCategory(categoryRepo, taskRepo),
        listCategories: new ListCategories(categoryRepo),
        createTask: new CreateTask(taskRepo, categoryRepo),
        updateTask: new UpdateTask(taskRepo, categoryRepo),
        archiveTask: new ArchiveTask(taskRepo),
        deleteTask: new DeleteTask(taskRepo),
        addSubtask: new AddSubtask(taskRepo),
        removeSubtask: new RemoveSubtask(taskRepo),
        reorderSubtasks: new ReorderSubtasks(taskRepo),
        toggleOccurrenceStatus: new ToggleOccurrenceStatus(taskRepo, occurrenceRepo),
        toggleOccurrenceSubtask: new ToggleOccurrenceSubtask(taskRepo, occurrenceRepo),
        getTodayAgenda: new GetTodayAgenda(taskRepo, categoryRepo, occurrenceRepo),
        getCalendarRange: new GetCalendarRange(taskRepo, categoryRepo, occurrenceRepo)
      }

      await this.seedDefaultCategoriesIfEmpty()

      this.scheduler = new TaskScheduler(taskRepo, occurrenceRepo, this.notifier)
      this.startSchedulerLoop()

      this.dbState = 'online'
      this.dbError = null
    } catch (error) {
      this.dbState = 'offline'
      this.dbError = error instanceof Error ? error.message : String(error)
    }

    const status = await this.getSystemStatus()
    this.onStatusChange?.(status)
    return status
  }

  private async seedDefaultCategoriesIfEmpty(): Promise<void> {
    if (!this.useCases) return
    const existing = await this.useCases.listCategories.execute()
    if (existing.length > 0) return

    for (const item of DEFAULT_CATEGORIES) {
      await this.useCases.createCategory.execute(item)
    }
  }

  private startSchedulerLoop(): void {
    this.stopSchedulerLoop()

    const tick = async (): Promise<void> => {
      if (!this.scheduler || this.dbState !== 'online') return
      try {
        await this.scheduler.checkAndDispatchDueReminders(new Date())
      } catch (error) {
        console.error('[TaskScheduler] Failed to check reminders:', error)
      }
    }

    void tick()
    this.schedulerTimer = setInterval(() => {
      void tick()
    }, 60_000)
  }

  private stopSchedulerLoop(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer)
      this.schedulerTimer = null
    }
  }

  async shutdown(): Promise<void> {
    this.stopSchedulerLoop()
    this.connectionManager.close()
  }
}