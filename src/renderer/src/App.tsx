import { type ReactElement, useEffect, useState } from 'react'
import { type AppView, Sidebar } from '@renderer/components/layout/Sidebar'
import { StatusBanner } from '@renderer/components/layout/StatusBanner'
import { useCategories } from '@renderer/hooks/useCategories'
import { useSystemStatus } from '@renderer/hooks/useSystemStatus'
import { useTheme } from '@renderer/hooks/useTheme'
import { CategoriesView } from '@renderer/pages/CategoriesView'
import styles from './App.module.css'

function App(): ReactElement {
  const [activeView, setActiveView] = useState<AppView>('today')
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

  useEffect(() => {
    const unsubscribe = window.todoApi.system.onNavigate((target) => {
      if (target === 'calendar') {
        setActiveView('calendar')
      } else {
        setActiveView('today')
      }
    })
    return unsubscribe
  }, [])

  const handleOpenNewTask = (): void => {
    // Na Fase 5B este botão abrirá o TaskFormModal em qualquer visão
    setActiveView('today')
  }

  return (
    <div className={styles.shell}>
      <Sidebar
        activeView={activeView}
        categoriesCount={categories.length}
        theme={theme}
        systemStatus={status}
        isUpdatingAutostart={isUpdatingAutostart}
        onSelectView={setActiveView}
        onNewTask={handleOpenNewTask}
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

          {activeView === 'today' && (
            <section className={styles.placeholder}>
              <span className={styles.placeholderTag}>Fase 5B</span>
              <h1 className={styles.placeholderTitle}>Visão Hoje</h1>
              <p className={styles.placeholderText}>
                Aqui entrarão os blocos de Atrasadas, Janelas de Horário (com aviso de conflito),
                Rotinas Diárias e Duração Livre, além do modal de criação e edição de tarefas.
              </p>
            </section>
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
    </div>
  )
}

export default App