import { createApp, ref } from 'vue'
import HomeView from '../src/HomeView.vue'
import { SAMPLES, type Cookbook, type Recipe } from '../src/cookbook'
import '../src/style.css'

const DOT = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// The home page with recipes that keep nothing: one with a photo, one whose photo cannot be read, one with only a name.
const recipes: Recipe[] = [
  ...SAMPLES,
  { ...SAMPLES[1], name: 'Soup with a photo', image: 'photo' },
  { ...SAMPLES[1], name: 'Soup with a lost photo', image: 'lost' },
  { name: 'Waterzooi', servings: 4 },
  { ...SAMPLES[2], name: 'Long lines', ingredients: [{ name: 'dark brown sugar from the shop on the corner of the market', amount: 150, unit: 'g', position: 1 }] },
]
const book = {
  name: 'Sam',
  rows: ref(recipes.map((data, i) => ({ key: String(i), data }))),
  pending: ref(0),
  image: (iri?: string) => Promise.resolve(iri === 'photo' ? DOT : undefined),
} as unknown as Cookbook
createApp(HomeView, { book, title: 'The family cookbook' }).mount('#app')
