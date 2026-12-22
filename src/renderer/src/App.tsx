import { type ReactElement, useEffect, useState } from 'react'
import type { CategoryDTO, SystemStatusDTO } from '@shared/dtos'

function App(): ReactElement {
  const [status, setStatus] = useState<SystemStatusDTO | null>(null)
  const [categories, setCategories] = useState<CategoryDTO[]>([])
  const [error, setError] = useState<string | null>(null)

  const loadCategories = async (): Promise<void> => {
    const res = await window.todoApi.categories.list()
    if (res.ok) {
      setCategories(res.data)
      setError(null)
    } else {
      setError(`${res.error.code}: ${res.error.message}`)
    }
  }

  useEffect(() => {
    void window.todoApi.system.getStatus().then((res) => {
      if (res.ok) {
        setStatus(res.data)
        if (res.data.dbState === 'online') {
          void loadCategories()
        }
      }
    })

    const unsubscribe = window.todoApi.system.onStatusChange((nextStatus) => {
      setStatus(nextStatus)
      if (nextStatus.dbState === 'online') {
        void loadCategories()
      }
    })

    return unsubscribe
  }, [])

  const handleToggleAutostart = async (): Promise<void> => {
    if (!status) return
    const res = await window.todoApi.system.toggleAutostart(!status.autostartEnabled)
    if (!res.ok) {
      setError(`${res.error.code}: ${res.error.message}`)
    }
  }

  const handleReconnect = async (): Promise<void> => {
    const res = await window.todoApi.system.reconnectDb()
    if (res.ok) {
      setStatus(res.data)
      if (res.data.dbState === 'online') {
        void loadCategories()
      }
    }
  }

  return (
    <main style={{ padding: '24px', fontFamily: 'sans-serif', lineHeight: 1.5 }}>
      <h1>Personal To-Do — Smoke Test IPC</h1>

      <section style={{ marginTop: '16px' }}>
        <p>
          <strong>MySQL:</strong> {status?.dbState ?? 'carregando...'}
        </p>
        {status?.dbError && <p style={{ color: '#ef4444' }}>{status.dbError}</p>}
        <p>
          <strong>Autostart Ubuntu:</strong>{' '}
          {status ? (status.autostartEnabled ? 'Ativo' : 'Inativo') : '...'}
        </p>

        <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
          <button type="button" onClick={() => void handleToggleAutostart()}>
            Alternar Autostart
          </button>
          <button type="button" onClick={() => void handleReconnect()}>
            Reconectar MySQL
          </button>
        </div>
      </section>

      <section style={{ marginTop: '24px' }}>
        <h2>Categorias no MySQL ({categories.length})</h2>
        {error && <p style={{ color: '#ef4444' }}>{error}</p>}
        <ul>
          {categories.map((cat) => (
            <li key={cat.id}>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: cat.colorHex,
                  marginRight: '8px'
                }}
              />
              {cat.name} ({cat.icon})
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

export default App