import { describe, expect, it, vi } from 'vitest'

// cookbook.ts opens its sign-in session when it loads, which reads the page address and localStorage.
vi.hoisted(() => {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) }
  Object.assign(globalThis, { location: { origin: 'https://cookbook.test' }, localStorage: storage })
})

const { SAMPLES, amount, firstLines, papers, parseIngredient, person } = await import('./cookbook')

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

describe('the card of a recipe without a photo', () => {
  const recipe = (over: object) => ({ name: 'Soup', servings: 4, ...over }) as Parameters<typeof firstLines>[0]
  it('shows the first four ingredients in order, without how they are cut', () => {
    expect(firstLines(SAMPLES[0])).toEqual(['2 chicken legs', '3 leeks', '40 g butter', '40 g flour'])
    expect(firstLines(recipe({ ingredients: [parseIngredient('salt', 2), parseIngredient('1 l stock', 1)] }))).toEqual(['1 l stock', 'salt'])
    expect(firstLines(recipe({}))).toEqual([])
  })
  it('gives a category one colour, whatever order the recipes are in', () => {
    const [pie, soup, bake] = ['Weeknight', 'Soups', 'Baking'].map((kind) => recipe({ categories: [kind, 'Family'] }))
    const of = papers([pie, soup, bake])
    expect([pie, soup, bake].map(of)).toEqual(['butter', 'sage', 'peach'])
    expect([pie, soup, bake].map(papers([bake, soup, pie, pie]))).toEqual(['butter', 'sage', 'peach'])
    expect(of(recipe({}))).toBe('plain')
    expect(of(recipe({ categories: [] }))).toBe('plain')
  })
  it('starts the colours again after the fourth category', () => {
    const five = ['A', 'B', 'C', 'D', 'E'].map((kind) => recipe({ categories: [kind] }))
    expect(five.map(papers(five))).toEqual(['peach', 'sage', 'butter', 'plum', 'peach'])
  })
})
