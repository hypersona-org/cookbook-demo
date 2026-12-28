import { describe, expect, test } from 'vitest'
import type { Recipe as CookbookRecipe } from './cookbookRecipe'
import { asShared, canMove, minutesOf, moveAll, nameAndNote, timeOf, type EarlierRow } from './earlier'
import type { Recipe } from './recipe'

const pie: CookbookRecipe = {
  name: 'Leek pie', description: 'For Sunday', servings: 6, minutes: 75, source: 'Oma Rita', categories: ['Dinner'], notes: ['Better the next day.'],
  ingredients: [{ name: 'leeks, in rings', amount: 3, position: 1 }, { name: 'butter', amount: 40, unit: 'g', position: 2 }],
  utensils: [{ name: 'pie dish', position: 1 }],
  steps: [{ text: 'Fry the leeks.', minutes: 10, note: 'Slowly.', image: 'https://a.example/step', position: 1 }, { text: 'Bake.', position: 2 }],
  image: 'https://a.example/dish', card: 'https://a.example/card', dateCreated: '2026-11-02T10:00:00Z',
}

describe('a recipe of the earlier kind as the shared Recipe', () => {
  test('keeps everything it says', () => {
    expect(asShared(pie)).toEqual({
      name: 'Leek pie', description: 'For Sunday', servings: 6, totalTime: 'PT75M', source: 'Oma Rita', categories: ['Dinner'], notes: ['Better the next day.'],
      ingredients: [{ name: 'leeks', note: 'in rings', amount: 3, position: 1 }, { name: 'butter', amount: 40, unit: 'g', position: 2 }],
      utensils: [{ name: 'pie dish', position: 1 }],
      steps: [{ text: 'Fry the leeks.', time: 'PT10M', note: 'Slowly.', image: 'https://a.example/step', position: 1 }, { text: 'Bake.', position: 2 }],
      image: ['https://a.example/dish'], basedOn: ['https://a.example/card'], createdAt: '2026-11-02T10:00:00Z',
    })
  })
  test('says nothing the recipe did not', () => {
    expect(asShared({ name: 'Waterzooi', servings: 4 })).toEqual({ name: 'Waterzooi', servings: 4 })
  })
})

test('an ingredient is split at its first comma, when there is something on both sides', () => {
  expect(nameAndNote('leeks, in rings, washed')).toEqual({ name: 'leeks', note: 'in rings, washed' })
  for (const whole of ['butter', ', in rings', 'leeks,']) expect(nameAndNote(whole)).toEqual({ name: whole })
})

test('durations read as minutes', () => {
  expect(minutesOf(timeOf(75))).toBe(75)
  expect(minutesOf('PT1H30M')).toBe(90)
  expect(minutesOf('P1DT2H')).toBe(1560)
  expect(minutesOf('P1W')).toBe(10080)
  expect(minutesOf('PT90S')).toBe(2)
  expect(minutesOf('PT1.5H')).toBe(90)
  for (const none of [undefined, '', 'an hour', 'P1M', 'P1Y', 'PT', 'PT1.2.3H']) expect(minutesOf(none)).toBeUndefined()
})

test('a recipe moves when it is stored, settled and holds nothing the copy would lose', () => {
  const row: EarlierRow = { key: 'a', resource: 'https://a.example/a', data: pie }
  expect(canMove(row, 'synced')).toBe(true)
  expect(canMove({ ...row, rest: {} }, 'synced')).toBe(true)
  expect(canMove({ ...row, resource: undefined }, 'synced')).toBe(false)
  expect(canMove(row, 'pending')).toBe(false)
  expect(canMove({ ...row, rest: { 'https://b.example/rating': [5] } }, 'synced')).toBe(false)
})

describe('moving', () => {
  const rows: EarlierRow[] = ['a', 'b', 'c'].map((key) => ({ key, resource: `https://a.example/${key}`, data: { ...pie, name: key } }))
  /** Notes what happens, in order. Storing the copy of `fails` goes wrong. */
  const recorder = (fails?: string, exists = async (_address: string) => true) => {
    const did: string[] = []
    const names: string[] = []
    return {
      did, names, exists,
      copy: async (recipe: Recipe, once: string) => {
        names.push(once)
        if (recipe.name === fails) throw new Error('away')
        did.push(`copy ${recipe.name}`)
        return `https://a.example/new-${recipe.name}`
      },
      copied: (address: string) => { did.push(`stored ${address}`) },
      remove: (key: string) => { did.push(`delete ${key}`) },
    }
  }

  test('deletes each recipe only after its copy is stored', async () => {
    const move = recorder()
    await moveAll(rows.slice(0, 2), move)
    expect(move.did).toEqual(['copy a', 'stored https://a.example/new-a', 'delete a', 'copy b', 'stored https://a.example/new-b', 'delete b'])
  })
  test('copies anew when an earlier try stored the copy and the person deleted it since', async () => {
    const move = recorder(undefined, async () => move.names.length > 1)
    await moveAll(rows.slice(0, 1), move)
    expect(move.did).toEqual(['copy a', 'copy a', 'stored https://a.example/new-a', 'delete a'])
    expect(move.names[1]).not.toBe(move.names[0])
  })
  test('deletes nothing while no copy can be read', async () => {
    const move = recorder(undefined, async () => false)
    await expect(moveAll(rows, move)).rejects.toThrow('the recipe stays')
    expect(move.did).toEqual(['copy a', 'copy a'])
    const away = recorder(undefined, () => Promise.reject(new Error('offline')))
    await expect(moveAll(rows, away)).rejects.toThrow('offline')
    expect(away.did).toEqual(['copy a'])
  })
  test('stops at the first copy that fails, and deletes nothing more', async () => {
    const move = recorder('b')
    await expect(moveAll(rows, move)).rejects.toThrow('away')
    expect(move.did.filter((step) => step.startsWith('delete'))).toEqual(['delete a'])
    expect(move.did).not.toContain('copy c')
  })
  test('names a copy the same each time, and another after a change', async () => {
    const [first, again, changed] = [recorder(), recorder(), recorder()]
    await moveAll(rows, first)
    await moveAll(rows, again)
    await moveAll([{ ...rows[0], data: { ...rows[0].data, servings: 2 } }], changed)
    expect(again.names).toEqual(first.names)
    expect(new Set([...first.names, ...changed.names]).size).toBe(4)
    expect(first.names[0]).toMatch(/^move-[0-9a-f]{32}$/)
  })
})
