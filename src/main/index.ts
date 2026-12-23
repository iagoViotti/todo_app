import { existsSync } from 'fs'
import dotenv from 'dotenv'
import { app, BrowserWindow, shell } from 'electron'
import { join, resolve } from 'path'
import { SystemNavigationTarget, SystemStatusDTO } from '@shared/dtos'
import { AppContainer } from './container'
import { IPC_CHANNELS } from './ipc/channels'
import { registerIpcHandlers } from './ipc/registerIpcHandlers'
import { TrayManager } from './system/TrayManager'

let mainWindow: BrowserWindow | null = null
let trayManager: TrayManager | null = null
let container: AppContainer | null = null
let isQuitting = false

const startedHidden = process.argv.includes('--hidden')

function showAndFocusWindow(navigateTo?: SystemNavigationTarget): void {
  if (!mainWindow) {
    createWindow(false)
  }

  if (mainWindow) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    }
    mainWindow.show()
    mainWindow.focus()

    if (navigateTo) {
      mainWindow.webContents.send(IPC_CHANNELS.SYSTEM_NAVIGATE_EVENT, navigateTo)
    }
  }
}

function broadcastStatus(status: SystemStatusDTO): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC_CHANNELS.SYSTEM_STATUS_EVENT, status)
  }
}

function resolveIconPath(fileName: 'icon.png' | 'tray-icon.png'): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'icons', fileName)
  }
  const devDir = fileName === 'icon.png' ? 'build' : 'resources'
  return resolve(__dirname, '../..', devDir, fileName)
}

function createWindow(hidden = false): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'Personal To-Do',
    icon: resolveIconPath('icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (!hidden) {
      mainWindow?.show()
    }
  })

  // Ao fechar a janela, minimiza para a bandeja para manter o TaskScheduler ativo
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Garante instancia unica no Ubuntu (evita dois agendadores rodando ao mesmo tempo)
const gotSingleInstanceLock = app.requestSingleInstanceLock()

function loadEnvironmentConfig(): void {
  const candidates = [
    join(app.getPath('userData'), '.env'),
    join(process.cwd(), '.env')
  ]

  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      dotenv.config({ path: envPath })
    }
  }
}

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showAndFocusWindow('today')
  })

  app.whenReady().then(async () => {
    loadEnvironmentConfig()

    container = new AppContainer({
      onNotificationClick: () => showAndFocusWindow('today'),
      onStatusChange: (status) => {
        trayManager?.setAutostartState(status.autostartEnabled)
        broadcastStatus(status)
      }
    })

    trayManager = new TrayManager({
      onOpenToday: () => showAndFocusWindow('today'),
      onOpenCalendar: () => showAndFocusWindow('calendar'),
      onNewTask: () => showAndFocusWindow('new-task'),
      onToggleAutostart: async (enabled) => {
        if (!container) return
        const actual = await container.setAutostart(enabled)
        trayManager?.setAutostartState(actual)
      },
      onQuit: () => {
        isQuitting = true
        app.quit()
      }
    },
      resolveIconPath('tray-icon.png')
    )

    registerIpcHandlers(container, (enabled) => {
      trayManager?.setAutostartState(enabled)
    })

    const initialStatus = await container.getSystemStatus()
    trayManager.init(initialStatus.autostartEnabled)

    createWindow(startedHidden)

    // Conecta ao MySQL sem travar a exibicao da janela
    void container.initializeDatabase()
  })

  app.on('window-all-closed', () => {
    // Mantem vivo na bandeja do sistema no Linux
  })

  app.on('before-quit', async () => {
    isQuitting = true
    trayManager?.destroy()
    if (container) {
      await container.shutdown()
    }
  })
}