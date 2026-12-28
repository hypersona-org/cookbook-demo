<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed, ref } from 'vue'
import Photo from './Photo.vue'
import { duration, line, ordered, origin, origins, type Cookbook, type Recipe } from './cookbook'

const props = defineProps<{ book: Cookbook, row: Row<Recipe> }>()
const recipe = computed(() => props.row.data)
// A recipe need not say how many it serves: its amounts are then shown as written.
const servings = ref(recipe.value.servings ?? 0)
const factor = computed(() => (recipe.value.servings ? servings.value / recipe.value.servings : 1))
const from = computed(() => origins(recipe.value))
const steps = computed(() => ordered(recipe.value.steps))
const notes = computed(() => [
  ...steps.value.filter((s) => s.note).map((s) => `On step ${s.position}: ${s.note}`),
  ...(recipe.value.notes ?? []),
])
const cook = () => { location.hash = `#/cook/${encodeURIComponent(props.row.key)}${servings.value ? `?serves=${servings.value}` : ''}` }
const remove = () => {
  if (!confirm(`Delete ${recipe.value.name}?`)) return
  props.book.remove(props.row.key)
  location.hash = ''
}
</script>

<template>
  <main class="page narrow recipe">
    <a class="back" href="#">← Cookbook</a>
    <Photo v-if="recipe.image?.length" class="hero" :book="book" :iri="recipe.image[0]" :alt="recipe.name" />
    <h1>{{ recipe.name }}</h1>
    <p v-if="origin(recipe) || recipe.description" class="byline">{{ [origin(recipe), recipe.description].filter(Boolean).join(' · ') }}</p>
    <div class="meta">
      <span v-if="duration(recipe)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{{ duration(recipe) }}</span>
      <span v-if="recipe.servings">Serves {{ recipe.servings }}</span>
      <button v-if="steps.length" class="primary" type="button" @click="cook">Cook mode</button>
    </div>

    <div class="columns">
      <section v-if="recipe.ingredients?.length || recipe.utensils?.length" class="box" aria-labelledby="ingredients">
        <header>
          <h2 id="ingredients">Ingredients</h2>
          <div v-if="recipe.servings" class="stepper">
            <button class="round" type="button" aria-label="Fewer servings" :disabled="servings <= 1" @click="servings--">−</button>
            <span aria-live="polite" :aria-label="`Serves ${servings}`">{{ servings }}</span>
            <button class="round" type="button" aria-label="More servings" @click="servings++">+</button>
          </div>
        </header>
        <ul><li v-for="i in ordered(recipe.ingredients)" :key="i.position">{{ line(i, factor) }}</li></ul>
        <template v-if="recipe.utensils?.length">
          <h3 class="ready">Have ready</h3>
          <ul><li v-for="u in ordered(recipe.utensils)" :key="u.name">{{ u.name }}</li></ul>
        </template>
      </section>
      <section v-if="steps.length || notes.length" aria-labelledby="steps">
        <h2 id="steps">Steps</h2>
        <ol class="steps">
          <li v-for="s in steps" :key="s.position"><span class="n">{{ s.position }}</span><span>{{ s.text }}<Photo v-if="s.image" class="step-shot" :book="book" :iri="s.image" :alt="`How step ${s.position} looks`" /></span></li>
        </ol>
        <p v-for="n in notes" :key="n" class="note">{{ n }}</p>
      </section>
    </div>

    <p v-if="from.pages.length" class="byline" style="margin-top: 32px">Taken from <template v-for="(page, i) in from.pages" :key="page.address">{{ i ? ', ' : '' }}<a :href="page.address" target="_blank" rel="noopener noreferrer">{{ page.site }}</a></template></p>
    <section v-for="card in from.photos" :key="card" style="margin-top: 40px">
      <h2>The card</h2>
      <Photo class="hero" style="height: auto; max-height: 480px; object-fit: contain; margin-top: 12px" :book="book" :iri="card" alt="The recipe card it was read from" />
    </section>
    <footer class="foot"><span></span><button class="link" type="button" @click="remove">Delete this recipe</button></footer>
  </main>
</template>
