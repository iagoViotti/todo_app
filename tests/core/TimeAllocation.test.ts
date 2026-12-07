import { describe, expect, it } from 'vitest'
import { DomainError } from '@core/errors/DomainError'
import { TimeAllocation } from '@core/value-objects/TimeAllocation'

describe('TimeAllocation', () => {
  it('cria alocacao sem duracao definida', () => {
    const allocation = TimeAllocation.none()
    expect(allocation.mode).toBe('NONE')
    expect(allocation.getDurationMinutes()).toBeNull()
    expect(allocation.isFixedWindow()).toBe(false)
  })

  it('cria duracao livre valida e rejeita valores invalidos', () => {
    const allocation = TimeAllocation.flexibleDuration(45)
    expect(allocation.getDurationMinutes()).toBe(45)
    expect(() => TimeAllocation.flexibleDuration(0)).toThrow(DomainError)
    expect(() => TimeAllocation.flexibleDuration(-15)).toThrow(DomainError)
    expect(() => TimeAllocation.flexibleDuration(12.5)).toThrow(DomainError)
  })

  it('cria janela fixa e calcula duracao automaticamente', () => {
    const window = TimeAllocation.fixedWindow('09:00', '10:30')
    expect(window.isFixedWindow()).toBe(true)
    expect(window.getDurationMinutes()).toBe(90)
  })

  it('rejeita janela fixa com horario de fim menor ou igual ao inicio', () => {
    expect(() => TimeAllocation.fixedWindow('14:00', '14:00')).toThrow(DomainError)
    expect(() => TimeAllocation.fixedWindow('15:00', '14:30')).toThrow(DomainError)
    expect(() => TimeAllocation.fixedWindow('25:00', '26:00')).toThrow(DomainError)
  })

  it('detecta sobreposicao entre janelas fixas corretamente', () => {
    const morningA = TimeAllocation.fixedWindow('09:00', '10:00')
    const morningB = TimeAllocation.fixedWindow('09:30', '11:00')
    const backToBack = TimeAllocation.fixedWindow('10:00', '11:00')
    const flexible = TimeAllocation.flexibleDuration(60)

    expect(morningA.overlapsWith(morningB)).toBe(true)
    expect(morningA.overlapsWith(backToBack)).toBe(false)
    expect(morningA.overlapsWith(flexible)).toBe(false)
  })
})