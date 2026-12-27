import type { ReactElement } from 'react'
import {
  BookOpen,
  Briefcase,
  Code2,
  Dumbbell,
  Folder,
  Gamepad2,
  Heart,
  Home,
  Music,
  ShoppingBag,
  Sparkles,
  User,
  Wallet,
  Wrench,
  type LucideIcon
} from 'lucide-react'

const ICON_MAP: Record<string, LucideIcon> = {
  folder: Folder,
  briefcase: Briefcase,
  user: User,
  'book-open': BookOpen,
  sparkles: Sparkles,
  code: Code2,
  dumbbell: Dumbbell,
  heart: Heart,
  home: Home,
  music: Music,
  gamepad: Gamepad2,
  wallet: Wallet,
  shopping: ShoppingBag,
  wrench: Wrench
}

export const CATEGORY_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'briefcase', label: 'Trabalho' },
  { value: 'user', label: 'Pessoal' },
  { value: 'book-open', label: 'Estudos' },
  { value: 'sparkles', label: 'Lazer' },
  { value: 'code', label: 'Dev' },
  { value: 'dumbbell', label: 'Treino' },
  { value: 'heart', label: 'Saúde' },
  { value: 'home', label: 'Casa' },
  { value: 'wallet', label: 'Finanças' },
  { value: 'music', label: 'Música' },
  { value: 'gamepad', label: 'Jogos' },
  { value: 'shopping', label: 'Compras' },
  { value: 'wrench', label: 'Manutenção' },
  { value: 'folder', label: 'Geral' }
]

export const CATEGORY_COLOR_PRESETS = [
  '#C9BEFA', // Estudos (lavanda)
  '#F9DF74', // Lazer (amarelo)
  '#F9B8DF', // Saúde (rosa)
  '#9FD4FA', // Trabalho (azul)
  '#9BE3B6', // Vida Pessoal (menta)
  '#F9B4A8', // Coral
  '#B8E6E1', // Turquesa suave
  '#FCD0A1', // Pêssego
  '#D4E09B', // Pistache
  '#D8D4CC'  // Pedra quente
]

export function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '')
  if (clean.length !== 6) return '#161917'

  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)

  // Luminância relativa simplificada (YIQ)
  const yiq = (r * 299 + g * 587 + b * 114) / 1000
  return yiq >= 150 ? '#161917' : '#FFFFFF'
}

interface CategoryIconProps {
  name: string
  size?: number
  color?: string
}

export function CategoryIcon({ name, size = 14, color }: CategoryIconProps): ReactElement {
  const Icon = ICON_MAP[name] ?? Folder
  return <Icon size={size} color={color} strokeWidth={2} />
}

