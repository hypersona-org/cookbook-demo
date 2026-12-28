import { describe, expect, it, vi } from 'vitest'

// cookbook.ts opens its sign-in session when it loads, which reads the page address and localStorage.
vi.hoisted(() => {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) }
  Object.assign(globalThis, { location: { origin: 'https://cookbook.test' }, localStorage: storage })
})

const { BASE, SAMPLES, amount, duration, firstLines, line, origins, papers, parseIngredient, person } = await import('./cookbook')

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
    expect(parseIngredient('½ lemon, zest and juice', 3)).toEqual({ name: 'lemon', note: 'zest and juice', position: 3, amount: 0.5 })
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

describe('what a recipe of another app may leave out or add', () => {
  it('takes the time of preparing and cooking when it names no total', () => {
    expect(duration({ name: 'Stew', totalTime: 'PT75M' })).toBe('1 h 15')
    expect(duration({ name: 'Stew', prepTime: 'PT20M', cookTime: 'PT1H' })).toBe('1 h 20')
    expect(duration({ name: 'Stew' })).toBeUndefined()
  })
  it('writes how an ingredient is prepared after its name', () => {
    expect(line({ name: 'leeks', note: 'in rings', amount: 3, position: 1 }, 2)).toBe('6 leeks, in rings')
  })
  it('tells the photo of the card from a page the recipe was taken from', () => {
    const card = `${BASE}/p/1/r/2`
    expect(origins({ name: 'Stew', basedOn: [card, 'https://www.stews.example/best', 'urn:isbn:123', 'javascript:alert(1)'] }))
      .toEqual({ photos: [card], pages: [{ address: 'https://www.stews.example/best', site: 'stews.example' }] })
    expect(origins({ name: 'Stew' })).toEqual({ photos: [], pages: [] })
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
