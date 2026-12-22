import type { ReactElement } from 'react'
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react'
import type { SystemStatusDTO } from '@shared/dtos'
import styles from './StatusBanner.module.css'

interface StatusBannerProps {
  status: SystemStatusDTO
  isReconnecting: boolean
  onReconnect: () => void
}

export function StatusBanner({
  status,
  isReconnecting,
  onReconnect
}: StatusBannerProps): ReactElement | null {
  if (status.dbState === 'online') {
    return null
  }

  const isConnecting = status.dbState === 'connecting' || isReconnecting

  return (
    <div
      role="status"
      className={`${styles.banner} ${isConnecting ? styles.connecting : styles.offline}`}
    >
      <div className={styles.messageGroup}>
        {isConnecting ? (
          <Loader2 size={16} className={styles.icon} />
        ) : (
          <AlertTriangle size={16} className={styles.icon} />
        )}
        <span className={styles.title}>
          {isConnecting ? 'Conectando ao SQLite local...' : 'SQLite indisponível'}
        </span>
        {status.dbError && !isConnecting && <span className={styles.detail}>{status.dbError}</span>}
      </div>

      {!isConnecting && (
        <button type="button" className={styles.reconnectButton} onClick={onReconnect}>
          <RefreshCw size={13} />
          Reconectar
        </button>
      )}
    </div>
  )
}