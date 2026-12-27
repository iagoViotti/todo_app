import type { ReactElement } from 'react'
import { CalendarDays, CheckSquare, Moon, Plus, Power, Sun, Tags } from 'lucide-react'
import type { SystemStatusDTO } from '@shared/dtos'
import type { ThemeMode } from '@renderer/hooks/useTheme'
import styles from './Sidebar.module.css'

export type AppView = 'today' | 'calendar' | 'categories'

interface SidebarProps {
  activeView: AppView
  categoriesCount: number
  theme: ThemeMode
  systemStatus: SystemStatusDTO
  isUpdatingAutostart: boolean
  onSelectView: (view: AppView) => void
  onNewTask: () => void
  onToggleTheme: () => void
  onToggleAutostart: () => void
}

export function Sidebar({
  activeView,
  categoriesCount,
  theme,
  systemStatus,
  isUpdatingAutostart,
  onSelectView,
  onNewTask,
  onToggleTheme,
  onToggleAutostart
}: SidebarProps): ReactElement {
  const dbDotClass =
    systemStatus.dbState === 'online'
      ? styles.dotOnline
      : systemStatus.dbState === 'connecting'
        ? styles.dotConnecting
        : styles.dotOffline

  return (
    <aside className={styles.sidebar}>
      <div className={styles.top}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>
            <span className={styles.brandSquare}>T</span>
            <span className={styles.brandTitle}>Todo.OS</span>
          </div>
        </div>

        <button
          type="button"
          className={styles.newTaskButton}
          onClick={onNewTask}
          disabled={systemStatus.dbState !== 'online'}
        >
          <Plus size={15} strokeWidth={2.5} />
          Nova Tarefa
        </button>

        <nav className={styles.nav} aria-label="Navegação principal">
          <span className={styles.navLabel}>Visões</span>

          <button
            type="button"
            className={`${styles.navItem} ${activeView === 'today' ? styles.navItemActive : ''}`}
            onClick={() => onSelectView('today')}
          >
            <span className={styles.navItemContent}>
              <CheckSquare
                size={16}
                className={activeView === 'today' ? styles.navIconActive : undefined}
              />
              Hoje
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navItem} ${activeView === 'calendar' ? styles.navItemActive : ''}`}
            onClick={() => onSelectView('calendar')}
          >
            <span className={styles.navItemContent}>
              <CalendarDays
                size={16}
                className={activeView === 'calendar' ? styles.navIconActive : undefined}
              />
              Calendário
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navItem} ${activeView === 'categories' ? styles.navItemActive : ''
              }`}
            onClick={() => onSelectView('categories')}
          >
            <span className={styles.navItemContent}>
              <Tags
                size={16}
                className={activeView === 'categories' ? styles.navIconActive : undefined}
              />
              Categorias
            </span>
            <span className={styles.navCount}>{categoriesCount}</span>
          </button>
        </nav>
      </div>

      <div className={styles.footer}>
        <button type="button" className={styles.controlRow} onClick={onToggleTheme}>
          <span className={styles.controlLabel}>
            {theme === 'dark' ? (
              <Moon size={14} className={styles.themeIcon} />
            ) : (
              <Sun size={14} className={styles.themeIcon} />
            )}
            Tema
          </span>
          <span className={`${styles.pill} ${styles.pillTheme}`}>
            {theme === 'dark' ? 'Escuro' : 'Claro'}
          </span>
        </button>

        <button
          type="button"
          className={styles.controlRow}
          onClick={onToggleAutostart}
          disabled={isUpdatingAutostart}
        >
          <span className={styles.controlLabel}>
            <Power size={14} />
            Autostart Ubuntu
          </span>
          <span
            className={`${styles.pill} ${systemStatus.autostartEnabled ? styles.pillActive : ''}`}
          >
            {systemStatus.autostartEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <div className={styles.dbRow}>
          <span className={styles.dbIndicator}>
            <span className={`${styles.dot} ${dbDotClass}`} />
            SQLite Local
          </span>
          <span className={systemStatus.dbState === 'online' ? styles.dbStateOnline : undefined}>
            {systemStatus.dbState}
          </span>
        </div>
      </div>
    </aside>
  )
}