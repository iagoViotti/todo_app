import { access, mkdir, unlink, writeFile } from 'fs/promises'
import os from 'os'
import { join } from 'path'
import { IAutostartService } from '@core/contracts/IAutostartService'

export interface UbuntuAutostartOptions {
  appName?: string
  desktopFileName?: string
  execPath: string
  autostartDir?: string
  startHidden?: boolean
}

export class UbuntuAutostartService implements IAutostartService {
  private readonly appName: string
  private readonly desktopFileName: string
  private readonly execPath: string
  private readonly autostartDir: string
  private readonly startHidden: boolean

  constructor(options: UbuntuAutostartOptions) {
    this.appName = options.appName ?? 'Personal To-Do'
    this.desktopFileName = options.desktopFileName ?? 'personal-todo-app.desktop'
    this.execPath = options.execPath
    this.autostartDir =
      options.autostartDir ??
      process.env.AUTOSTART_DIR ??
      join(os.homedir(), '.config', 'autostart')
    this.startHidden = options.startHidden ?? true
  }

  private getDesktopFilePath(): string {
    return join(this.autostartDir, this.desktopFileName)
  }

  async enable(): Promise<void> {
    await mkdir(this.autostartDir, { recursive: true })

    const args = this.startHidden ? ' --hidden' : ''
    const escapedExec = `"${this.execPath.replace(/"/g, '\\"')}"${args}`

    const content = [
      '[Desktop Entry]',
      'Type=Application',
      'Version=1.0',
      `Name=${this.appName}`,
      'Comment=Gerenciador pessoal de tarefas e rotinas',
      `Exec=${escapedExec}`,
      'Terminal=false',
      'StartupNotify=false',
      'X-GNOME-Autostart-enabled=true',
      ''
    ].join('\n')

    await writeFile(this.getDesktopFilePath(), content, 'utf-8')
  }

  async disable(): Promise<void> {
    try {
      await unlink(this.getDesktopFilePath())
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT') {
        throw error
      }
    }
  }

  async isEnabled(): Promise<boolean> {
    try {
      await access(this.getDesktopFilePath())
      return true
    } catch {
      return false
    }
  }
}