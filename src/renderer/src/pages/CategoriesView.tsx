import { type FormEvent, type ReactElement, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { CategoryDTO, CreateCategoryDTO, UpdateCategoryDTO } from '@shared/dtos'
import { CategoryBadge } from '@renderer/components/categories/CategoryBadge'
import {
  CATEGORY_COLOR_PRESETS,
  CATEGORY_ICON_OPTIONS,
  CategoryIcon
} from '@renderer/components/categories/CategoryIcon'
import styles from './CategoriesView.module.css'

interface CategoriesViewProps {
  categories: CategoryDTO[]
  loading: boolean
  error: string | null
  disabled: boolean
  onClearError: () => void
  onCreate: (input: CreateCategoryDTO) => Promise<boolean>
  onUpdate: (input: UpdateCategoryDTO) => Promise<boolean>
  onDelete: (categoryId: string) => Promise<boolean>
}

export function CategoriesView({
  categories,
  loading,
  error,
  disabled,
  onClearError,
  onCreate,
  onUpdate,
  onDelete
}: CategoriesViewProps): ReactElement {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [colorHex, setColorHex] = useState(CATEGORY_COLOR_PRESETS[0])
  const [icon, setIcon] = useState('briefcase')
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const resetForm = (): void => {
    setEditingId(null)
    setName('')
    setColorHex(CATEGORY_COLOR_PRESETS[0])
    setIcon('briefcase')
    setLocalError(null)
  }

  const startEdit = (category: CategoryDTO): void => {
    setEditingId(category.id)
    setName(category.name)
    setColorHex(category.colorHex)
    setIcon(category.icon)
    setLocalError(null)
    onClearError()
  }

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setLocalError('Informe um nome para a categoria.')
      return
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(colorHex)) {
      setLocalError('A cor deve estar no formato hexadecimal #RRGGBB.')
      return
    }

    setLocalError(null)
    setSubmitting(true)
    try {
      const ok = editingId
        ? await onUpdate({ id: editingId, name: trimmed, colorHex, icon })
        : await onCreate({ name: trimmed, colorHex, icon })

      if (ok) {
        resetForm()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (category: CategoryDTO): Promise<void> => {
    const confirmed = window.confirm(`Excluir a categoria "${category.name}"?`)
    if (!confirmed) return

    const ok = await onDelete(category.id)
    if (ok && editingId === category.id) {
      resetForm()
    }
  }

  const activeError = localError ?? error
  const previewColor = /^#[0-9A-Fa-f]{6}$/.test(colorHex) ? colorHex : '#3B82F6'

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Organização por natureza</span>
          <h1 className={styles.title}>Categorias</h1>
        </div>
        <span className={styles.eyebrow}>{categories.length} cadastradas</span>
      </header>

      {activeError && (
        <div className={styles.errorBox} role="alert">
          <span>{activeError}</span>
          <button
            type="button"
            className={styles.errorDismiss}
            onClick={() => {
              setLocalError(null)
              onClearError()
            }}
          >
            Fechar
          </button>
        </div>
      )}

      <div className={styles.grid}>
        <form className={styles.panel} onSubmit={(e) => void handleSubmit(e)}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingId ? 'Editar categoria' : 'Nova categoria'}
            </h2>
          </div>

          <div className={styles.previewBox}>
            <span className={styles.previewLabel}>Prévia</span>
            <CategoryBadge
              name={name.trim() || 'Nome da categoria'}
              colorHex={previewColor}
              icon={icon}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="category-name" className={styles.label}>
              Nome
            </label>
            <input
              id="category-name"
              type="text"
              maxLength={80}
              className={styles.input}
              placeholder="Ex.: Trabalho, Estudos, Treino"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={disabled || submitting}
            />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Cor de destaque</span>
            <div className={styles.colorRow}>
              {CATEGORY_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  title={preset}
                  aria-label={`Selecionar cor ${preset}`}
                  className={`${styles.colorSwatch} ${colorHex.toUpperCase() === preset ? styles.colorSwatchActive : ''
                    }`}
                  style={{ backgroundColor: preset }}
                  onClick={() => setColorHex(preset)}
                  disabled={disabled || submitting}
                />
              ))}
            </div>
            <div className={styles.hexInputRow}>
              <input
                type="text"
                maxLength={7}
                className={`${styles.input} ${styles.hexInput}`}
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                aria-label="Código hexadecimal da cor"
                disabled={disabled || submitting}
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Ícone</span>
            <div className={styles.iconGrid}>
              {CATEGORY_ICON_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  title={option.label}
                  aria-label={`Ícone ${option.label}`}
                  className={`${styles.iconButton} ${icon === option.value ? styles.iconButtonActive : ''
                    }`}
                  onClick={() => setIcon(option.value)}
                  disabled={disabled || submitting}
                >
                  <CategoryIcon name={option.value} size={15} />
                </button>
              ))}
            </div>
          </div>

          <div className={styles.formActions}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={disabled || submitting}
            >
              {submitting ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Criar categoria'}
            </button>
            {editingId && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={resetForm}
                disabled={submitting}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <section aria-label="Lista de categorias">
          {loading && categories.length === 0 ? (
            <div className={styles.empty}>Carregando categorias...</div>
          ) : categories.length === 0 ? (
            <div className={styles.empty}>
              Nenhuma categoria encontrada. Crie a primeira no formulário ao lado.
            </div>
          ) : (
            <div className={styles.list}>
              {categories.map((category) => (
                <article
                  key={category.id}
                  className={`${styles.card} ${editingId === category.id ? styles.cardEditing : ''
                    }`}
                >
                  <div className={styles.cardTop}>
                    <CategoryBadge
                      name={category.name}
                      colorHex={category.colorHex}
                      icon={category.icon}
                    />
                    <span className={styles.cardMeta}>{category.colorHex}</span>
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.cardActionBtn}
                      onClick={() => startEdit(category)}
                      disabled={disabled}
                    >
                      <Pencil size={13} />
                      Editar
                    </button>
                    <button
                      type="button"
                      className={`${styles.cardActionBtn} ${styles.cardDeleteBtn}`}
                      onClick={() => void handleDelete(category)}
                      disabled={disabled}
                    >
                      <Trash2 size={13} />
                      Excluir
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}