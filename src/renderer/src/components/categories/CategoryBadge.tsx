import type { ReactElement } from 'react'
import { CategoryIcon, getContrastTextColor } from './CategoryIcon'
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
  const textColor = getContrastTextColor(colorHex)

  return (
    <span
      className={`${styles.badge} ${compact ? styles.compact : ''}`}
      style={{ backgroundColor: colorHex, color: textColor }}
    >
      <CategoryIcon name={icon} size={compact ? 12 : 13} color={textColor} />
      <span className={styles.label}>{name}</span>
    </span>
  )
}