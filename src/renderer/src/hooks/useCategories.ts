import { useCallback, useEffect, useState } from 'react'
import type {
  CategoryDTO,
  CreateCategoryDTO,
  DbConnectionState,
  UpdateCategoryDTO
} from '@shared/dtos'

export function useCategories(dbState: DbConnectionState): {
  categories: CategoryDTO[]
  loading: boolean
  error: string | null
  clearError: () => void
  reload: () => Promise<void>
  createCategory: (input: CreateCategoryDTO) => Promise<boolean>
  updateCategory: (input: UpdateCategoryDTO) => Promise<boolean>
  deleteCategory: (categoryId: string) => Promise<boolean>
} {
  const [categories, setCategories] = useState<CategoryDTO[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (dbState !== 'online') return
    setLoading(true)
    setError(null)
    try {
      const res = await window.todoApi.categories.list()
      if (res.ok) {
        setCategories(res.data)
      } else {
        setError(res.error.message)
      }
    } finally {
      setLoading(false)
    }
  }, [dbState])

  useEffect(() => {
    if (dbState === 'online') {
      void reload()
    }
  }, [dbState, reload])

  const createCategory = useCallback(
    async (input: CreateCategoryDTO): Promise<boolean> => {
      setError(null)
      const res = await window.todoApi.categories.create(input)
      if (!res.ok) {
        setError(res.error.message)
        return false
      }
      await reload()
      return true
    },
    [reload]
  )

  const updateCategory = useCallback(
    async (input: UpdateCategoryDTO): Promise<boolean> => {
      setError(null)
      const res = await window.todoApi.categories.update(input)
      if (!res.ok) {
        setError(res.error.message)
        return false
      }
      await reload()
      return true
    },
    [reload]
  )

  const deleteCategory = useCallback(
    async (categoryId: string): Promise<boolean> => {
      setError(null)
      const res = await window.todoApi.categories.delete(categoryId)
      if (!res.ok) {
        setError(res.error.message)
        return false
      }
      await reload()
      return true
    },
    [reload]
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    categories,
    loading,
    error,
    clearError,
    reload,
    createCategory,
    updateCategory,
    deleteCategory
  }
}