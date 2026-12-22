import type { ReactElement } from 'react'
import { CategoryIcon } from './CategoryIcon'
import styles from './CategoryBadge.module.css'

interface CategoryBadgeProps {
  name: string
  colorHex: string
  icon: string
  compact?: boolean
}

export function CategoryBadge({
  name,
  colorHex,
  icon,
  compact = false
}: CategoryBadgeProps): ReactElement {
  return (
    <span
      className={`${styles.badge} ${compact ? styles.compact : ''}`}
      style={{ borderLeft: `3px solid ${colorHex}` }}
    >
      <CategoryIcon name={icon} size={compact ? 11 : 13} color={colorHex} />
      <span className={styles.label}>{name}</span>
    </span>
  )
}