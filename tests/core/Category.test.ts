import { describe, expect, it } from 'vitest'
import { Category } from '@core/entities/Category'
import { DomainError } from '@core/errors/DomainError'

describe('Category Entity', () => {
  it('cria categoria valida normalizando nome e cor hexadecimal', () => {
    const category = Category.create({
      name: '  Trabalho  ',
      colorHex: '#ef4444',
      icon: 'briefcase'
    })

    expect(category.id).toBeTruthy()
    expect(category.name).toBe('Trabalho')
    expect(category.colorHex).toBe('#EF4444')
    expect(category.icon).toBe('briefcase')
  })

  it('rejeita nome vazio ou cor hexadecimal invalida', () => {
    expect(() => Category.create({ name: '   ' })).toThrow(DomainError)
    expect(() => Category.create({ name: 'Lazer', colorHex: 'red' })).toThrow(DomainError)
    expect(() => Category.create({ name: 'Lazer', colorHex: '#FFF' })).toThrow(DomainError)
  })

  it('permite renomear e atualizar estilo mantendo invariantes', () => {
    const category = Category.create({ name: 'Pessoal' })
    category.rename('Vida Pessoal')
    category.updateStyle('#3b82f6', 'heart')

    expect(category.name).toBe('Vida Pessoal')
    expect(category.colorHex).toBe('#3B82F6')
    expect(category.icon).toBe('heart')
  })
})