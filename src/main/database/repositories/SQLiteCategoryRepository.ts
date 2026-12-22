import Database from 'better-sqlite3'
import { ICategoryRepository } from '@core/contracts/ICategoryRepository'
import { Category } from '@core/entities/Category'

interface CategoryRow {
  id: string
  name: string
  color_hex: string
  icon: string
  created_at: string
  updated_at: string
}

export class SQLiteCategoryRepository implements ICategoryRepository {
  constructor(private readonly db: Database.Database) { }

  async save(category: Category): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO categories (id, name, color_hex, icon, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           color_hex = excluded.color_hex,
           icon = excluded.icon,
           updated_at = excluded.updated_at`
      )
      .run(
        category.id,
        category.name,
        category.colorHex,
        category.icon,
        category.createdAt.toISOString(),
        category.updatedAt.toISOString()
      )
  }

  async findAll(): Promise<Category[]> {
    const rows = this.db
      .prepare(
        'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories ORDER BY name ASC'
      )
      .all() as CategoryRow[]

    return rows.map((row) => this.toEntity(row))
  }

  async findById(id: string): Promise<Category | null> {
    const row = this.db
      .prepare(
        'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories WHERE id = ? LIMIT 1'
      )
      .get(id) as CategoryRow | undefined

    return row ? this.toEntity(row) : null
  }

  async findByName(name: string): Promise<Category | null> {
    const row = this.db
      .prepare(
        'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories WHERE name = ? COLLATE NOCASE LIMIT 1'
      )
      .get(name.trim()) as CategoryRow | undefined

    return row ? this.toEntity(row) : null
  }

  async delete(id: string): Promise<void> {
    this.db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  }

  private toEntity(row: CategoryRow): Category {
    return Category.reconstitute({
      id: row.id,
      name: row.name,
      colorHex: row.color_hex,
      icon: row.icon,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    })
  }
}