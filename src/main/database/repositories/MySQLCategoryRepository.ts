import { Pool, RowDataPacket } from 'mysql2/promise'
import { ICategoryRepository } from '@core/contracts/ICategoryRepository'
import { Category } from '@core/entities/Category'

interface CategoryRow extends RowDataPacket {
  id: string
  name: string
  color_hex: string
  icon: string
  created_at: Date
  updated_at: Date
}

export class MySQLCategoryRepository implements ICategoryRepository {
  constructor(private readonly pool: Pool) { }

  async save(category: Category): Promise<void> {
    await this.pool.execute(
      `INSERT INTO categories (id, name, color_hex, icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         color_hex = VALUES(color_hex),
         icon = VALUES(icon),
         updated_at = VALUES(updated_at)`,
      [
        category.id,
        category.name,
        category.colorHex,
        category.icon,
        category.createdAt,
        category.updatedAt
      ]
    )
  }

  async findAll(): Promise<Category[]> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories ORDER BY name ASC'
    )
    return rows.map((row) => this.toEntity(row))
  }

  async findById(id: string): Promise<Category | null> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories WHERE id = ? LIMIT 1',
      [id]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async findByName(name: string): Promise<Category | null> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      'SELECT id, name, color_hex, icon, created_at, updated_at FROM categories WHERE name = ? LIMIT 1',
      [name.trim()]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async delete(id: string): Promise<void> {
    await this.pool.execute('DELETE FROM categories WHERE id = ?', [id])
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