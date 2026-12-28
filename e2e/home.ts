import { createApp, ref } from 'vue'
import HomeView from '../src/HomeView.vue'
import { SAMPLES, type Access, type Cookbook, type Moving, type Recipe } from '../src/cookbook'
import '../src/style.css'

const DOT = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// The home page with recipes that keep nothing: one with a photo, one whose photo cannot be read, one with only a name.
const recipes: Recipe[] = [
  ...SAMPLES,
  { ...SAMPLES[1], name: 'Soup with a photo', image: ['photo'] },
  { ...SAMPLES[1], name: 'Soup with a lost photo', image: ['lost'] },
  { name: 'Waterzooi' },
  { ...SAMPLES[2], name: 'Long lines', ingredients: [{ name: 'dark brown sugar from the shop on the corner of the market', amount: 150, unit: 'g', position: 1 }] },
]
// ?access=ask shows a connection from before the shared Recipe, ?movable=3 recipes that can move to it.
const asked = new URLSearchParams(location.search)
const movable = ref(Number(asked.get('movable') ?? 0))
const moving = ref<Moving>()
const book = {
  name: 'Sam',
  rows: ref(recipes.map((data, i) => ({ key: String(i), data }))),
  pending: ref(0),
  access: ref<Access>(asked.get('access') as Access ?? 'given'),
  movable,
  staying: ref(Number(asked.get('staying') ?? 0)),
  moving,
  ask: () => Promise.reject(new Error('away')),
  // The first try stops after one recipe, the second goes on to the end. Each step waits for the test's click on it.
  move: async () => {
    const again = moving.value?.stopped
    moving.value = { done: 0, of: movable.value }
    await new Promise((resolve) => addEventListener('next', resolve, { once: true }))
    movable.value = again ? 0 : movable.value - 1
    moving.value = again ? undefined : { done: 1, of: movable.value + 1, stopped: true }
  },
  image: (iri?: string) => Promise.resolve(iri === 'photo' ? DOT : undefined),
} as unknown as Cookbook
createApp(HomeView, { book, title: 'The family cookbook' }).mount('#app')
