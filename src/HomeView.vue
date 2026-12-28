<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import IndexCard from './IndexCard.vue'
import Photo from './Photo.vue'
import SharedRecipes from './SharedRecipes.vue'
import { SAMPLES, duration, haves, origin, papers, person, uses, usesLabel, type Cookbook } from './cookbook'

const props = defineProps<{ book: Cookbook, title: string }>()
defineEmits<{ add: [] }>()

const search = ref('')
const filter = ref<string>()
const rows = computed(() => props.book.rows.value)
/** New recipes are saved as the shared Recipe, so adding one waits until the person allowed that kind. */
const mayAdd = computed(() => props.book.access.value === 'given')

/** People the recipes came from, then the categories, as in "All · Oma Jeanne · Weeknight · Baking". */
const filters = computed(() => {
  const people = new Set(rows.value.map((r) => person(r.data)).filter((p): p is string => !!p))
  const categories = new Set(rows.value.flatMap((r) => r.data.categories ?? []))
  return [...people, ...[...categories].filter((c) => !people.has(c))]
})

const have = computed(() => haves(search.value))
const shown = computed(() => {
  const list = rows.value
    .filter((r) => !filter.value || person(r.data) === filter.value || r.data.categories?.includes(filter.value))
    .map((row) => ({ row, used: uses(row.data, have.value) }))
  if (have.value.length === 0) return list
  return list.filter((r) => r.used.length > 0).sort((a, b) => b.used.length - a.used.length)
})
const count = computed(() => `${shown.value.length} recipe${shown.value.length === 1 ? ' uses' : 's use'} ${have.value.length === 1 ? 'it' : 'them'}`)
const total = computed(() => `${rows.value.length} recipe${rows.value.length === 1 ? '' : 's'} in your Hypersona.`)
const offline = ref(!navigator.onLine)
const online = () => { offline.value = !navigator.onLine }
onMounted(() => { addEventListener('online', online); addEventListener('offline', online) })
onUnmounted(() => { removeEventListener('online', online); removeEventListener('offline', online) })
const state = computed(() => {
  const waiting = props.book.pending.value
  const changes = `${waiting} change${waiting === 1 ? '' : 's'} waiting`
  if (offline.value) return waiting === 0 ? 'Offline' : `Offline · ${changes}`
  return waiting === 0 ? 'All saved' : changes
})

const paper = computed(() => papers(rows.value.map((r) => r.data)))

const open = (key: string) => { location.hash = `#/recipe/${encodeURIComponent(key)}` }
const samples = () => SAMPLES.forEach((recipe) => props.book.add(recipe))
const disconnect = async () => {
  const waiting = props.book.pending.value
  if (waiting && !confirm(`${waiting} change${waiting === 1 ? ' is' : 's are'} not saved in your Hypersona yet and will be lost. Disconnect anyway?`)) return
  await props.book.disconnect()
  location.reload()
}
</script>

<template>
  <main class="page">
    <div class="head">
      <div>
        <h1>{{ title }}</h1>
        <p class="lede">{{ total }} Got a card? Give your assistant a photo of it.</p>
      </div>
      <button v-if="mayAdd" class="primary" type="button" @click="$emit('add')">Add a recipe</button>
    </div>

    <SharedRecipes :book="book" />

    <label class="search">
      <input v-model="search" type="text" enterkeyhint="search" placeholder="What do you have?" aria-label="What do you have? Ingredients, separated by commas" />
      <span v-if="have.length" class="count">· {{ count }}</span>
    </label>

    <div v-if="filters.length" class="chips" role="group" aria-label="Show">
      <button class="chip" type="button" :aria-pressed="!filter" @click="filter = undefined">All</button>
      <button v-for="f in filters" :key="f" class="chip" type="button" :aria-pressed="filter === f" @click="filter = filter === f ? undefined : f">{{ f }}</button>
    </div>

    <div v-if="rows.length === 0" class="empty">
      <h2>No recipes yet</h2>
      <p>Add the first one, or give your assistant a photo of a recipe card.</p>
      <div v-if="mayAdd" class="first">
        <button class="primary" type="button" @click="$emit('add')">Add a recipe</button>
        <button class="secondary" type="button" @click="samples">Add three sample recipes</button>
      </div>
    </div>
    <p v-else-if="shown.length === 0" class="empty">No recipe uses that yet.</p>

    <div class="grid">
      <button v-for="{ row, used } in shown" :key="row.key" class="card" type="button" @click="open(row.key)">
        <Photo class="photo" :book="book" :iri="row.data.image?.[0]" :alt="row.data.name">
          <template #default="{ loading }">
            <IndexCard class="photo" :recipe="row.data" :paper="paper(row.data)" :blank="loading" />
          </template>
        </Photo>
        <div class="body">
          <span v-if="usesLabel(used, have.length)" class="tag">{{ usesLabel(used, have.length) }}</span>
          <h2>{{ row.data.name }}</h2>
          <span v-if="origin(row.data)" class="byline">{{ origin(row.data) }}</span>
          <span class="short">{{ [origin(row.data), duration(row.data)].filter(Boolean).join(' · ') }}</span>
          <span class="meta">
            <span v-if="duration(row.data)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{{ duration(row.data) }}</span>
            <span v-if="row.data.servings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.8a3.5 3.5 0 010 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></svg>Serves {{ row.data.servings }}</span>
          </span>
        </div>
      </button>
    </div>

    <button v-if="rows.length && mayAdd" class="primary phone-add" type="button" @click="$emit('add')">Add a recipe</button>

    <div v-if="rows.length" class="ask">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></svg>
      <span>Or ask your assistant: "I have leeks, chicken and half a lemon. What can I make from my cookbook?" It answers from your own recipes.</span>
    </div>

    <footer class="foot">
      <span :data-tone="offline || book.pending.value > 0 ? 'wait' : 'ok'">{{ state }}</span>
      <span>Connected to {{ book.name || 'your Hypersona' }} · <button class="link" type="button" @click="disconnect">Disconnect Cookbook</button> · <a href="https://github.com/hypersona-org/cookbook-demo">Source on GitHub</a></span>
    </footer>
  </main>
</template>
