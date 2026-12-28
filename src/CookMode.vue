<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import Photo from './Photo.vue'
import { ingredientsOf, line, ordered, type Cookbook, type Recipe } from './cookbook'

const props = defineProps<{ book: Cookbook, row: Row<Recipe> }>()
const recipe = computed(() => props.row.data)
const steps = computed(() => ordered(recipe.value.steps))
const asked = Number(new URLSearchParams(location.hash.split('?')[1]).get('serves'))
const servings = ref(asked > 0 ? asked : recipe.value.servings ?? 0)
const at = ref(0)
const step = computed(() => steps.value[at.value])
const needed = computed(() => (step.value ? ingredientsOf(step.value, ordered(recipe.value.ingredients)) : []))
const factor = computed(() => (recipe.value.servings ? servings.value / recipe.value.servings : 1))

// The screen stays on while the person cooks, where the browser allows it.
let lock: WakeLockSentinel | undefined
const awake = ref(false)
const keepAwake = async () => {
  try {
    lock = await navigator.wakeLock?.request('screen')
    awake.value = lock !== undefined
  } catch {
    awake.value = false
  }
}
const onVisible = () => { if (document.visibilityState === 'visible') void keepAwake() }
onMounted(() => { void keepAwake(); document.addEventListener('visibilitychange', onVisible) })
onUnmounted(() => { void lock?.release(); document.removeEventListener('visibilitychange', onVisible) })

const close = () => { location.hash = `#/recipe/${encodeURIComponent(props.row.key)}` }
const next = () => (at.value < steps.value.length - 1 ? at.value++ : close())
const onKey = (event: KeyboardEvent) => {
  if (event.key === 'ArrowRight') next()
  if (event.key === 'ArrowLeft' && at.value > 0) at.value--
  if (event.key === 'Escape') close()
}
onMounted(() => addEventListener('keydown', onKey))
onUnmounted(() => removeEventListener('keydown', onKey))
</script>

<template>
  <div class="cook" role="dialog" aria-modal="true" :aria-label="`Cooking ${recipe.name}`">
    <div v-if="step" class="inner">
      <div class="top">
        <button class="link" type="button" @click="close">✕ Close</button>
        <span>Step {{ at + 1 }} of {{ steps.length }}</span>
      </div>
      <div class="progress" aria-hidden="true"><span v-for="(s, i) in steps" :key="s.position" :class="{ on: i <= at }"></span></div>
      <Photo v-if="step.image || recipe.image?.length" :key="step.image ?? recipe.image?.[0]" :book="book" :iri="step.image ?? recipe.image?.[0]" :alt="step.image ? `How step ${at + 1} looks` : recipe.name" />
      <span class="byline">{{ recipe.name }}</span>
      <p class="say" aria-live="polite">{{ step.text }}</p>
      <section v-if="needed.length" class="box">
        <header>
          <span>For this step</span>
          <span v-if="recipe.servings" class="stepper" style="color: var(--fg); font-size: 14px">
            <button class="round" type="button" aria-label="Fewer servings" :disabled="servings <= 1" @click="servings--">−</button>
            Serves {{ servings }}
            <button class="round" type="button" aria-label="More servings" @click="servings++">+</button>
          </span>
        </header>
        <ul><li v-for="i in needed" :key="i.position">{{ line(i, factor) }}</li></ul>
      </section>
      <section v-if="at === 0 && recipe.utensils?.length" class="box">
        <header><span>Have ready</span></header>
        <ul><li v-for="u in ordered(recipe.utensils)" :key="u.name">{{ u.name }}</li></ul>
      </section>
      <p v-if="step.note" class="note" style="margin: 0">{{ step.note }}</p>
      <div class="grow"></div>
      <p v-if="awake" class="awake">Screen stays on while you cook</p>
      <p v-else class="awake keys">Use ← and → to move between steps</p>
      <div class="nav">
        <button class="secondary" type="button" :disabled="at === 0" @click="at--">Back</button>
        <button class="primary" type="button" @click="next">{{ at === steps.length - 1 ? 'Done' : 'Next step' }}</button>
      </div>
    </div>
  </div>
</template>
