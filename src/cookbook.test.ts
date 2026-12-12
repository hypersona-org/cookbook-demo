import { describe, expect, it, vi } from 'vitest'

// cookbook.ts opens its sign-in session when it loads, which reads the page address and localStorage.
vi.hoisted(() => {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) }
  Object.assign(globalThis, { location: { origin: 'https://cookbook.test' }, localStorage: storage })
})

const { amount, parseIngredient, person } = await import('./cookbook')

describe('person', () => {
  const of = (source: string) => person({ source } as Parameters<typeof person>[0])
  it('names who a source belongs to', () => {
    expect(of("Oma Jeanne's card")).toBe('Oma Jeanne')
    expect(of('From Tante Mie’s notebook')).toBe('Tante Mie')
    expect(of("from Jan's")).toBe('Jan')
  })
  it('needs a possessive that ends a word', () => {
    expect(of("Jan'son recipes")).toBeUndefined()
    expect(of('A cookbook')).toBeUndefined()
    expect(of('')).toBeUndefined()
  })
})

describe('parseIngredient', () => {
  it('reads an amount, a fraction and a unit', () => {
    expect(parseIngredient('40 g butter', 1)).toEqual({ name: 'butter', position: 1, amount: 40, unit: 'g' })
    expect(parseIngredient('1½ cups milk', 2)).toEqual({ name: 'milk', position: 2, amount: 1.5, unit: 'cups' })
    expect(parseIngredient('½ lemon, zest and juice', 3)).toEqual({ name: 'lemon, zest and juice', position: 3, amount: 0.5 })
    expect(parseIngredient('2,5 dl cream', 4)).toEqual({ name: 'cream', position: 4, amount: 2.5, unit: 'dl' })
  })
  it('keeps the text as the name when nothing else is left', () => {
    expect(parseIngredient('salt', 5)).toEqual({ name: 'salt', position: 5 })
    expect(parseIngredient('3', 6)).toEqual({ name: '3', position: 6, amount: 3 })
  })
})

describe('amount', () => {
  it('writes the closest kitchen fraction', () => {
    expect(amount(0.5)).toBe('½')
    expect(amount(2)).toBe('2')
  })
})
