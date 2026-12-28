// Recipes saved before December 2026 have a kind of the cookbook's own, `recipes`. New ones have the shared Recipe of
// Hypersona's `food` package, which any app can use. The cookbook shows both, and here is how the first become the
// second: how one reads as a shared Recipe, and how the person's recipes move once they ask for it.
import type { Rest } from '@hypersona-org/sdk'
import type { Recipe as CookbookRecipe } from './cookbookRecipe' // generated, see README
import type { Recipe } from './recipe' // generated, see README

const MINUTES: Record<string, number> = { W: 7 * 24 * 60, D: 24 * 60, H: 60, M: 1, S: 1 / 60 }

/** The minutes of an ISO 8601 duration, 90 for "PT1H30M". Undefined for text that is none, or counts months or years. */
export function minutesOf(time: string | undefined): number | undefined {
  const [date, clock = ''] = (time ?? '').split('T')
  if (!date.startsWith('P') || /[YM]/.test(date)) return undefined
  const parts = [...`${date.slice(1)}${clock}`.matchAll(/([\d.]{1,12})([WDHMS])/g)]
  if (parts.length === 0) return undefined
  const minutes = Math.round(parts.reduce((sum, [, count, unit]) => sum + Number(count) * MINUTES[unit], 0))
  return Number.isNaN(minutes) ? undefined : minutes
}

/** The minutes a person typed, as the duration a recipe keeps: "PT75M" for 75. */
export const timeOf = (minutes: number) => `PT${Math.round(minutes)}M`

/** "leeks, in rings" as the ingredient and how it is prepared. Together they read as the text did. */
export function nameAndNote(text: string): { name: string, note?: string } {
  const comma = text.indexOf(',')
  const name = text.slice(0, comma).trim()
  const note = text.slice(comma + 1).trim()
  return comma > 0 && name && note ? { name, note } : { name: text }
}

/** A recipe of the cookbook's own kind as the shared Recipe, with everything it says. */
export function asShared(recipe: CookbookRecipe): Recipe {
  const { minutes, ingredients, steps, image, card, dateCreated, ...same } = recipe
  return {
    ...same,
    ...(minutes ? { totalTime: timeOf(minutes) } : {}),
    ...(ingredients ? { ingredients: ingredients.map((i) => ({ ...i, ...nameAndNote(i.name) })) } : {}),
    ...(steps ? { steps: steps.map(({ minutes: takes, ...step }) => ({ ...step, ...(takes ? { time: timeOf(takes) } : {}) })) } : {}),
    ...(image ? { image: [image] } : {}),
    ...(card ? { basedOn: [card] } : {}),
    ...(dateCreated ? { createdAt: dateCreated } : {}),
  }
}

/** A recipe of the earlier kind as the device has it. */
export interface EarlierRow { key: string, resource?: string, data: CookbookRecipe, rest?: Rest }

/**
 * Whether a recipe can move. One that is not stored yet waits. One that holds something another app added, outside the
 * kind (`rest`), stays as it is: the copy would not have it. So does one the server refused to change or delete.
 */
export const canMove = (row: EarlierRow, status: string) =>
  row.resource !== undefined && status === 'synced' && !holdsMore(row)

/** Whether a recipe holds something outside the kind, which its copy would lose. */
export const holdsMore = (row: EarlierRow) => Object.keys(row.rest ?? {}).length > 0

export interface Move {
  /** Stores the copy and answers its address. The same `once` answers the first address again, also when that copy was deleted since. */
  copy(recipe: Recipe, once: string): Promise<string>
  /** Whether Hypersona has a recipe at this address now. */
  exists(address: string): Promise<boolean>
  /** Called when the copy is stored, before the earlier recipe goes. */
  copied(address: string, recipe: Recipe): void
  /** Deletes the earlier recipe. */
  remove(key: string): void
}

/**
 * Moves recipes one by one: each is deleted only once its copy was read back. It stops at the first copy that fails, and
 * what did not move yet is as it was. Trying again goes on from there.
 */
export async function moveAll(rows: EarlierRow[], move: Move): Promise<void> {
  for (const row of rows) {
    const recipe = asShared(row.data)
    let address = await move.copy(recipe, await once(row.resource!, recipe))
    if (!await move.exists(address)) {
      // Stored by an earlier try and deleted since, so this is the only one left: copy it anew.
      address = await move.copy(recipe, `move-${crypto.randomUUID()}`)
      if (!await move.exists(address)) throw new Error('The copy cannot be read, so the recipe stays.')
    }
    move.copied(address, recipe)
    move.remove(row.key)
  }
}

/** Names the copy of this recipe as it is now, so a copy whose answer was lost is not stored twice. */
async function once(resource: string, recipe: Recipe): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${resource} ${JSON.stringify(recipe)}`))
  return `move-${[...new Uint8Array(bytes).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}
