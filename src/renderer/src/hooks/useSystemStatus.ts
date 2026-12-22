import { useCallback, useEffect, useState } from 'react'
import type { SystemStatusDTO } from '@shared/dtos'

export function useSystemStatus(): {
  status: SystemStatusDTO
  isReconnecting: boolean
  isUpdatingAutostart: boolean
  systemError: string | null
  toggleAutostart: () => Promise<void>
  reconnectDb: () => Promise<void>
} {
  const [status, setStatus] = useState<SystemStatusDTO>({
    dbState: 'connecting',
    dbError: null,
    autostartEnabled: false
  })
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [isUpdatingAutostart, setIsUpdatingAutostart] = useState(false)
  const [systemError, setSystemError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void window.todoApi.system.getStatus().then((res) => {
      if (!active) return
      if (res.ok) {
        setStatus(res.data)
      } else {
        setSystemError(res.error.message)
      }
    })

    const unsubscribe = window.todoApi.system.onStatusChange((next) => {
      setStatus(next)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const toggleAutostart = useCallback(async () => {
    setIsUpdatingAutostart(true)
    setSystemError(null)
    try {
      const res = await window.todoApi.system.toggleAutostart(!status.autostartEnabled)
      if (res.ok) {
        setStatus((prev) => ({ ...prev, autostartEnabled: res.data.autostartEnabled }))
      } else {
        setSystemError(res.error.message)
      }
    } finally {
      setIsUpdatingAutostart(false)
    }
  }, [status.autostartEnabled])

  const reconnectDb = useCallback(async () => {
    setIsReconnecting(true)
    setSystemError(null)
    try {
      const res = await window.todoApi.system.reconnectDb()
      if (res.ok) {
        setStatus(res.data)
      } else {
        setSystemError(res.error.message)
      }
    } finally {
      setIsReconnecting(false)
    }
  }, [])

  return {
    status,
    isReconnecting,
    isUpdatingAutostart,
    systemError,
    toggleAutostart,
    reconnectDb
  }
}