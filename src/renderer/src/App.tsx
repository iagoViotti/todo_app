import { type ReactElement, useCallback, useEffect, useState } from 'react'
import type { AgendaTaskItemDTO } from '@shared/dtos'
import { type AppView, Sidebar } from '@renderer/components/layout/Sidebar'
import { StatusBanner } from '@renderer/components/layout/StatusBanner'
import { TaskFormModal } from '@renderer/components/tasks/TaskFormModal'
import { useCategories } from '@renderer/hooks/useCategories'
import { useSystemStatus } from '@renderer/hooks/useSystemStatus'
import { useTheme } from '@renderer/hooks/useTheme'
import { CategoriesView } from '@renderer/pages/CategoriesView'
import { TodayView } from '@renderer/pages/TodayView'
import { getTodayIsoDate } from '@renderer/utils/dateUtils'
import styles from './App.module.css'

function App(): ReactElement {
  const [activeView, setActiveView] = useState<AppView>('today')
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<AgendaTaskItemDTO | null>(null)
  const [modalDefaultDate, setModalDefaultDate] = useState<string>(getTodayIsoDate)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const { theme, toggleTheme } = useTheme()
  const { status, isReconnecting, isUpdatingAutostart, toggleAutostart, reconnectDb } =
    useSystemStatus()
  const {
    categories,
    loading: categoriesLoading,
    error: categoriesError,
    clearError: clearCategoriesError,
    createCategory,
    updateCategory,
    deleteCategory
  } = useCategories(status.dbState)

  const openNewTaskModal = useCallback((defaultDate?: string) => {
    setEditingTask(null)
    setModalDefaultDate(defaultDate ?? getTodayIsoDate())
    setIsTaskModalOpen(true)
  }, [])

  const openEditTaskModal = useCallback((item: AgendaTaskItemDTO) => {
    setEditingTask(item)
    setModalDefaultDate(item.referenceDate)
    setIsTaskModalOpen(true)
  }, [])

  const handleTaskSaved = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1)
  }, [])

  useEffect(() => {
    const unsubscribe = window.todoApi.system.onNavigate((target) => {
      if (target === 'calendar') {
        setActiveView('calendar')
      } else if (target === 'new-task') {
        setActiveView('today')
        openNewTaskModal()
      } else {
        setActiveView('today')
      }
    })
    return unsubscribe
  }, [openNewTaskModal])

  return (
    <div className={styles.shell}>
      <Sidebar
        activeView={activeView}
        categoriesCount={categories.length}
        theme={theme}
        systemStatus={status}
        isUpdatingAutostart={isUpdatingAutostart}
        onSelectView={setActiveView}
        onNewTask={() => openNewTaskModal()}
        onToggleTheme={toggleTheme}
        onToggleAutostart={() => void toggleAutostart()}
      />

      <div className={styles.mainColumn}>
        <StatusBanner
          status={status}
          isReconnecting={isReconnecting}
          onReconnect={() => void reconnectDb()}
        />

        <main className={styles.content}>
          {activeView === 'today' && (
            <TodayView
              dbState={status.dbState}
              categories={categories}
              refreshTrigger={refreshTrigger}
              onNewTask={openNewTaskModal}
              onEditTask={openEditTaskModal}
            />
          )}

          {activeView === 'categories' && (
            <CategoriesView
              categories={categories}
              loading={categoriesLoading}
              error={categoriesError}
              disabled={status.dbState !== 'online'}
              onClearError={clearCategoriesError}
              onCreate={createCategory}
              onUpdate={updateCategory}
              onDelete={deleteCategory}
            />
          )}

          {activeView === 'calendar' && (
            <section className={styles.placeholder}>
              <span className={styles.placeholderTag}>Fase 5C</span>
              <h1 className={styles.placeholderTitle}>Visão Calendário</h1>
              <p className={styles.placeholderText}>
                Aqui entrarão a grade mensal, a linha do tempo semanal e o painel lateral de
                inspeção do dia com criação rápida na data clicada.
              </p>
            </section>
          )}
        </main>
      </div>

      <TaskFormModal
        isOpen={isTaskModalOpen}
        categories={categories}
        editingTask={editingTask}
        defaultDate={modalDefaultDate}
        onClose={() => setIsTaskModalOpen(false)}
        onSaved={handleTaskSaved}
      />
    </div>
  )
}

export default App