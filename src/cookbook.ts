// The family cookbook's data: recipes in the person's own Hypersona, typed by the recipes shape on ShapeHub, and the
// photos that go with them. There is no backend: the browser talks to Hypersona directly and keeps a copy offline.
import { OAuthError, OAuthSession, bearerFetch, createClient } from '@hypersona-org/sdk'
import { openSync, type Row, type Synced } from '@hypersona-org/sdk/sync'
import { shallowRef } from 'vue'
import { recipeShape, type Ingredient, type Recipe, type Step, type Tool } from './recipe' // generated, see README

export type { Ingredient, Recipe, Step, Tool }

export const BASE = import.meta.env.VITE_HYPERSONA ?? 'https://app.hypersona.org'
/** Photos are journal photos, so Chronicle shows them too. A user package cannot publish a file kind yet. */
export const PHOTO = 'https://hypersona.org/shapehub/journal@1.0.0#Photo'
const CONFORMS_TO = 'http://purl.org/dc/terms/conformsTo'
/** Recipes stored before utensils and step photos. The cookbook reads them, and saves them as the current version. */
export const EARLIER = [recipeShape.iri.replace('@1.1.0#', '@1.0.0#')]

// Sign-in sends the person back to the app's root. The app's client ID is the address of the client ID document it
// serves next to it (scripts/client-document.mjs), unless VITE_CLIENT_ID names another, such as a local registration.
const REDIRECT_URI = new URL(import.meta.env.BASE_URL, location.origin).href // "/" locally, "/cookbook-demo/" on Pages
export const session = new OAuthSession({
  issuer: BASE,
  clientId: import.meta.env.VITE_CLIENT_ID || new URL('client.json', REDIRECT_URI).href,
  redirectUri: REDIRECT_URI,
  store: localStorage,
  // Recipes are the cookbook's own. Photos are a kind Chronicle keeps too, so the cookbook only reads and adds them.
  // The consent page shows one purpose for the whole request, so the server refuses two different ones: name it once.
  access: [
    { datatypes: [recipeShape.iri, ...EARLIER], actions: ['read', 'create', 'modify', 'delete'], purpose: 'Keep the family recipes, with photos of the dishes and the recipe cards, in your own Hypersona' },
    { datatypes: [PHOTO], actions: ['read', 'create'] },
  ],
})

export interface Cookbook {
  name: string
  recipes: Synced<Recipe>
  rows: ReturnType<typeof shallowRef<Row<Recipe>[]>>
  pending: ReturnType<typeof shallowRef<number>>
  addPhoto(image: Blob): Promise<string>
  image(iri: string | undefined): Promise<string | undefined>
  disconnect(): Promise<void>
}

/**
 * Finishes a sign-in that came back to the page, then opens the cookbook, or answers undefined when not connected.
 * `say` gets a sentence for the person when the sign-in did not connect.
 */
export async function open(onLost: () => void, say: (note: string) => void): Promise<Cookbook | undefined> {
  if (new URLSearchParams(location.search).has('state')) {
    await session.complete(location.href).catch((error: unknown) => say(error instanceof OAuthError && error.code === 'access_denied'
      ? 'Access wasn’t granted. Connect again when you’re ready.' // a "no" on the consent screen leaves us signed out
      : 'Connecting didn’t work. Try again.'))
    history.replaceState(null, '', location.pathname)
  }
  const connection = session.connection()
  // The persona's id is in its storage address: {base}/p/{persona}/storage
  const persona = connection && /\/p\/([^/]+)\/storage$/.exec(new URL(connection.storage).pathname)?.[1]
  if (!connection || !persona) return undefined

  const client = createClient({ base: BASE, persona: decodeURIComponent(persona), auth: session })
  const authorized = bearerFetch(session, BASE)
  const recipes = openSync(client, recipeShape, { container: 'Recipes', alsoReads: EARLIER, onAuthRequired: onLost })
  const rows = shallowRef<Row<Recipe>[]>([])
  const pending = shallowRef(0)
  const refresh = () => {
    rows.value = [...recipes.rows.toArray].sort((a, b) => a.data.name.localeCompare(b.data.name))
    pending.value = recipes.pending()
  }
  recipes.rows.subscribeChanges(refresh)
  recipes.onStatus(refresh)
  addEventListener('online', () => { recipes.retryNow(); refresh() })
  void recipes.ready.then(refresh)

  const images = new Map<string, Promise<string | undefined>>()
  return {
    name: connection.name ?? '',
    recipes,
    rows,
    pending,
    /** Stores a photo as its own file in the persona, typed as a journal photo, and answers its address. */
    async addPhoto(image: Blob) {
      const headers = new Headers({ 'Content-Type': image.type || 'image/jpeg' })
      headers.append('Link', `<${PHOTO}>; rel="${CONFORMS_TO}"`)
      headers.set('Idempotency-Key', `"${crypto.randomUUID()}"`)
      const response = await authorized(connection.storage, { method: 'POST', headers, body: image, cache: 'no-store', credentials: 'omit' })
      const location = response.headers.get('Location')
      if (!response.ok || location === null) throw new Error('The photo wasn’t saved. Try again, or add the recipe without it.')
      const iri = new URL(location, connection.storage).href
      images.set(iri, Promise.resolve(URL.createObjectURL(image)))
      return iri
    },
    /** A photo in Hypersona needs the app's token, so it is read once and shown from memory. */
    image(iri) {
      if (!iri) return Promise.resolve(undefined)
      if (!iri.startsWith(BASE)) return Promise.resolve(iri)
      let url = images.get(iri)
      if (url === undefined) {
        url = authorized(iri, { cache: 'no-store', credentials: 'omit' })
          .then(async (response) => (response.ok ? URL.createObjectURL(await response.blob()) : undefined))
          .catch(() => undefined)
        images.set(iri, url)
      }
      return url
    },
    async disconnect() {
      await recipes.disconnect()
      session.disconnect()
    },
  }
}

// What a recipe says, in words.

/** "From Oma Jeanne's card", or the source as written when it already says who added it. */
export function origin(recipe: Recipe): string | undefined {
  const source = recipe.source?.trim()
  if (!source) return undefined
  return /^(added|from)\b/i.test(source) ? source[0].toUpperCase() + source.slice(1) : `From ${source}`
}

/** The person a source names, such as "Oma Jeanne" in "Oma Jeanne's card", for the filters. */
export function person(recipe: Recipe): string | undefined {
  const source = recipe.source?.trim() ?? ''
  const from = /^from\s+/i.exec(source)?.[0].length ?? 0
  // The name runs from after "from" to the first 's (or ’s) that ends a word, on the first line.
  for (let i = from + 1; i < source.length && source[i - 1] !== '\n'; i++) {
    if ((source[i] === "'" || source[i] === '’') && (source[i + 1] === 's' || source[i + 1] === 'S') && !WORD.test(source[i + 2] ?? '')) {
      return source.slice(from, i)
    }
  }
  return undefined
}

const WORD = /\w/

export function duration(minutes: number | undefined): string | undefined {
  if (!minutes) return undefined
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m}`
}

const FRACTIONS: [number, string][] = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']]

/** An amount as a cook writes it: 1½, ¼, 250. */
export function amount(value: number): string {
  if (value >= 20) return String(Math.round(value / 5) * 5 || Math.round(value))
  const whole = Math.floor(value)
  const rest = value - whole
  if (rest < 0.08) return String(whole)
  if (rest > 0.92) return String(whole + 1)
  const [, sign] = FRACTIONS.reduce((best, f) => (Math.abs(f[0] - rest) < Math.abs(best[0] - rest) ? f : best), FRACTIONS[0]!)
  return whole === 0 ? sign : `${whole}${sign}`
}

/** "40 g butter" for the servings asked, scaled from the servings the recipe was written for. */
export function line(ingredient: Ingredient, factor: number): string {
  const scaled = ingredient.amount === undefined ? undefined : ingredient.amount * factor
  // "1 chicken leg", not "1 chicken legs", when the amount scales down to one or less.
  const name = scaled !== undefined && scaled <= 1.08 && !ingredient.unit && (ingredient.amount ?? 0) > 1
    ? ingredient.name.replace(/^([^,]*?)s\b/, '$1')
    : ingredient.name
  const parts = [scaled === undefined ? undefined : amount(scaled), ingredient.unit, name]
  return parts.filter(Boolean).join(' ')
}

export const ordered = <T extends { position: number }>(items: T[] | undefined): T[] =>
  [...(items ?? [])].sort((a, b) => a.position - b.position)

/** The first lines of a recipe's card: "3 leeks", without how they are cut ("3 leeks, in rings"). */
export function firstLines(recipe: Recipe, most = 4): string[] {
  return ordered(recipe.ingredients).slice(0, most).map((i) => line({ ...i, name: i.name.split(',')[0].trim() || i.name }, 1))
}

const PAPERS = ['peach', 'sage', 'butter', 'plum']

/** The colour of each recipe's card: one per category, by the recipe's first category, and plain without one. */
export function papers(recipes: Recipe[]): (recipe: Recipe) => string {
  const shelf = [...new Set(recipes.flatMap((r) => r.categories?.slice(0, 1) ?? []))].sort((a, b) => a.localeCompare(b))
  return ({ categories }) => (categories?.length ? PAPERS[shelf.indexOf(categories[0]) % PAPERS.length] : 'plain')
}

/** The main word of an ingredient, "leek" for "3 leeks, in rings", to find it in a step or a search. */
function stem(word: string): string {
  return word.toLowerCase().replace(/(oes|es|s)$/, (end) => (end === 'oes' ? 'o' : ''))
}

function words(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2).map(stem)
}

/**
 * The ingredients a step mentions by name, for cook mode. A step that names an ingredient's own word ("stock") picks
 * it; a step that only names a shared word ("chicken", for chicken legs and chicken stock) picks the first of them.
 */
export function ingredientsOf(step: Step, ingredients: Ingredient[]): Ingredient[] {
  const said = new Set(words(step.text))
  const taken = new Set<string>()
  return ingredients.filter((i) => {
    const named = words(i.name.split(',')[0])
    const head = named.at(-1)
    if (head && said.has(head)) return true
    const shared = named.filter((w) => said.has(w) && !taken.has(w))
    shared.forEach((w) => taken.add(w))
    return shared.length > 0
  })
}

/** Splits "leeks, chicken, half a lemon" into what the person has. */
export function haves(search: string): string[] {
  return search.split(/,|\band\b/).map((s) => s.trim()).filter(Boolean)
}

/** Which of the things the person has a recipe uses. */
export function uses(recipe: Recipe, have: string[]): string[] {
  const names = (recipe.ingredients ?? []).flatMap((i) => words(i.name))
  const title = words(recipe.name)
  return have.filter((thing) => {
    const asked = words(thing).filter((w) => !['half', 'some', 'few', 'little'].includes(w))
    return asked.length > 0 && asked.some((w) => names.includes(w) || title.includes(w))
  })
}

/** "Uses all three", "Uses leeks", "Uses chicken and leeks". */
export function usesLabel(used: string[], asked: number): string | undefined {
  if (used.length === 0) return undefined
  const counts = ['', 'one', 'both', 'all three', 'all four', 'all five']
  if (used.length === asked && asked > 1) return `Uses ${counts[asked] ?? 'all of them'}`
  const plain = used.map((u) => u.replace(/^(half|a|an|some)\s+(a\s+)?/i, ''))
  return `Uses ${plain.length === 1 ? plain[0] : `${plain.slice(0, -1).join(', ')} and ${plain.at(-1)}`}`
}

const UNITS = ['g', 'kg', 'ml', 'cl', 'dl', 'l', 'tsp', 'tbsp', 'cup', 'cups', 'pinch', 'sheet', 'sheets', 'clove', 'cloves', 'tin', 'tins']

/** Reads "40 g butter" or "½ lemon, zest and juice" as an ingredient, for the add form. */
export function parseIngredient(text: string, position: number): Ingredient {
  const vulgar: Record<string, number> = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '⅔': 2 / 3, '¾': 0.75 }
  // A number, then a fraction sign, each optional, then the rest: read one after the other, without backtracking.
  let rest = text.trim()
  const digits = /^\d+(?:[.,]\d+)?/.exec(rest)?.[0]
  if (digits) rest = rest.slice(digits.length).trimStart()
  const fraction = rest[0] !== undefined && Object.hasOwn(vulgar, rest[0]) ? rest[0] : undefined
  if (fraction) rest = rest.slice(1).trimStart()
  const number = (digits ? Number(digits.replace(',', '.')) : 0) + (fraction ? vulgar[fraction] : 0)
  let unit: string | undefined
  const first = rest.split(/\s+/)[0]
  if (number > 0 && UNITS.includes(first.toLowerCase())) {
    unit = first
    rest = rest.slice(first.length).trim()
  }
  return { name: rest || text.trim(), position, ...(number > 0 ? { amount: number } : {}), ...(unit ? { unit } : {}) }
}

/** Reads an amount as a cook types it: "2", "1,5", "½" or "1½". Answers undefined for anything else. */
export function parseAmount(text: string): number | undefined {
  const vulgar: Record<string, number> = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '⅔': 2 / 3, '¾': 0.75 }
  const match = /^(\d+(?:[.,]\d+)?)?\s*([¼⅓½⅔¾])?$/.exec(text.trim())
  if (!match || (!match[1] && !match[2])) return undefined
  const value = (match[1] ? Number(match[1].replace(',', '.')) : 0) + (match[2] ? vulgar[match[2]] : 0)
  return value > 0 ? value : undefined
}

/** The kinds the family's recipes already use, most used first, for the add form's suggestions. */
export function kindsUsed(recipes: Recipe[]): string[] {
  const counts = new Map<string, number>()
  for (const kind of recipes.flatMap((r) => r.categories ?? [])) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([kind]) => kind)
}

/** Three synthetic recipes for an empty cookbook, so a first look is not a blank page. */
export const SAMPLES: Recipe[] = [
  {
    name: 'Chicken and leek pie', servings: 6, minutes: 75, source: "Oma Jeanne's card", categories: ['Weeknight'],
    ingredients: ['2 chicken legs', '3 leeks, in rings', '40 g butter', '40 g flour', '500 ml chicken stock',
      '½ lemon, zest and juice', '1 sheet puff pastry', '1 egg, to brush'].map((t, i) => parseIngredient(t, i + 1)),
    utensils: ['Large pot', 'Pie dish, 24 cm', 'Pastry brush'].map((name, i) => ({ name, position: i + 1 })),
    steps: [
      'Simmer the chicken legs in the stock for 30 minutes. Lift them out and pull the meat from the bones.',
      'Soften the leeks in the butter over low heat, about 10 minutes.',
      'Stir in the flour, then the stock little by little until it thickens.',
      'Add the chicken, the lemon zest and juice. Taste for salt and pepper.',
      'Pour into a dish, cover with the pastry and brush with egg.',
      'Bake at 200 °C for 25 minutes, until golden.',
    ].map((text, i) => ({ text, position: i + 1, ...(i === 3 ? { note: 'A little more lemon than you think.' } : {}) })),
  },
  {
    name: 'Leek and potato soup', servings: 4, minutes: 40, source: 'Papa', categories: ['Soups'],
    ingredients: ['3 leeks, in rings', '500 g potatoes, in cubes', '30 g butter', '1 l vegetable stock', '100 ml cream']
      .map((t, i) => parseIngredient(t, i + 1)),
    steps: ['Soften the leeks in the butter, about 8 minutes.', 'Add the potatoes and the stock and simmer for 20 minutes.',
      'Blend until smooth, stir in the cream and season.'].map((text, i) => ({ text, position: i + 1 })),
  },
  {
    name: 'Speculaas', servings: 30, minutes: 120, source: "Oma Jeanne's card", categories: ['Baking'],
    ingredients: ['250 g flour', '150 g dark brown sugar', '125 g butter', '2 tbsp speculaas spices', '1 egg']
      .map((t, i) => parseIngredient(t, i + 1)),
    steps: ['Rub the butter into the flour, sugar and spices.', 'Knead in the egg, wrap the dough and rest it overnight.',
      'Roll out, press into the moulds and bake at 175 °C for 20 minutes.'].map((text, i) => ({ text, position: i + 1 })),
  },
].map((r) => ({ ...r, dateCreated: new Date().toISOString() }))
