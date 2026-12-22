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
  '#3B82F6',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
  '#F97316',
  '#64748B'
]

interface CategoryIconProps {
  name: string
  size?: number
  color?: string
}

export function CategoryIcon({ name, size = 14, color }: CategoryIconProps): ReactElement {
  const Icon = ICON_MAP[name] ?? Folder
  return <Icon size={size} color={color} strokeWidth={2} />
}