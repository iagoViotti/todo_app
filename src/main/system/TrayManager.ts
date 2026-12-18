import { existsSync } from 'fs'
import { Menu, NativeImage, Tray, nativeImage } from 'electron'

export interface TrayCallbacks {
  onOpenToday: () => void
  onOpenCalendar: () => void
  onNewTask: () => void
  onToggleAutostart: (enabled: boolean) => Promise<void>
  onQuit: () => void
}

function createFallbackTrayIcon(): NativeImage {
  const size = 16
  const buffer = Buffer.alloc(size * size * 4)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4
      const isBorder = x === 0 || y === 0 || x === size - 1 || y === size - 1
      const isCorner =
        (x < 2 && y < 2) ||
        (x >= size - 2 && y < 2) ||
        (x < 2 && y >= size - 2) ||
        (x >= size - 2 && y >= size - 2)

      if (isCorner) {
        buffer[offset] = 0
        buffer[offset + 1] = 0
        buffer[offset + 2] = 0
        buffer[offset + 3] = 0
        continue
      }

      // Checkmark branco simplificado no centro
      const isCheck =
        (x === 4 && y === 8) ||
        (x === 5 && y === 9) ||
        (x === 6 && y === 10) ||
        (x === 7 && y === 9) ||
        (x === 8 && y === 8) ||
        (x === 9 && y === 7) ||
        (x === 10 && y === 6) ||
        (x === 11 && y === 5)

      if (isCheck) {
        // BGRA branco
        buffer[offset] = 255
        buffer[offset + 1] = 255
        buffer[offset + 2] = 255
        buffer[offset + 3] = 255
      } else if (isBorder) {
        // BGRA azul escuro (#1D4ED8)
        buffer[offset] = 216
        buffer[offset + 1] = 78
        buffer[offset + 2] = 29
        buffer[offset + 3] = 255
      } else {
        // BGRA azul (#3B82F6)
        buffer[offset] = 246
        buffer[offset + 1] = 130
        buffer[offset + 2] = 59
        buffer[offset + 3] = 255
      }
    }
  }

  return nativeImage.createFromBitmap(buffer, { width: size, height: size })
}

export class TrayManager {
  private tray: Tray | null = null
  private autostartEnabled = false

  constructor(
    private readonly callbacks: TrayCallbacks,
    private readonly iconPath?: string
  ) { }

  init(initialAutostartEnabled: boolean): void {
    this.autostartEnabled = initialAutostartEnabled

    const icon =
      this.iconPath && existsSync(this.iconPath)
        ? nativeImage.createFromPath(this.iconPath).resize({ width: 16, height: 16 })
        : createFallbackTrayIcon()

    this.tray = new Tray(icon)
    this.tray.setToolTip('Personal To-Do')
    this.tray.on('click', () => this.callbacks.onOpenToday())
    this.rebuildMenu()
  }

  setAutostartState(enabled: boolean): void {
    this.autostartEnabled = enabled
    this.rebuildMenu()
  }

  private rebuildMenu(): void {
    if (!this.tray) return

    const menu = Menu.buildFromTemplate([
      {
        label: 'Abrir Visão Hoje',
        click: () => this.callbacks.onOpenToday()
      },
      {
        label: 'Abrir Calendário',
        click: () => this.callbacks.onOpenCalendar()
      },
      {
        label: 'Nova Tarefa',
        click: () => this.callbacks.onNewTask()
      },
      { type: 'separator' },
      {
        label: 'Iniciar com o Ubuntu',
        type: 'checkbox',
        checked: this.autostartEnabled,
        click: async (menuItem) => {
          await this.callbacks.onToggleAutostart(menuItem.checked)
        }
      },
      { type: 'separator' },
      {
        label: 'Sair completamente',
        click: () => this.callbacks.onQuit()
      }
    ])

    this.tray.setContextMenu(menu)
  }

  destroy(): void {
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }
  }
}