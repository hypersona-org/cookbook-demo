<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import AddRecipe from './AddRecipe.vue'
import CookMode from './CookMode.vue'
import HomeView from './HomeView.vue'
import RecipeView from './RecipeView.vue'
import { open, session, type Cookbook } from './cookbook'

const book = shallowRef<Cookbook>()
const opening = ref(true)
const lost = ref(false)
const note = ref('')
const route = ref(location.hash)
const adding = ref(false)
addEventListener('hashchange', () => { route.value = location.hash; scrollTo(0, 0) })

onMounted(async () => {
  book.value = await open(() => { lost.value = true; note.value = 'Cookbook lost its connection. Connect again to carry on.' }, (text) => { note.value = text })
  opening.value = false
})

// The Connect button says itself why connecting failed. Offline the reason is known here, so only this note shows.
const notConnected = (event: Event) => {
  if (navigator.onLine) { note.value = ''; return }
  event.preventDefault()
  note.value = 'You’re offline. Connect again when you’re back online.'
}
const connect = (el: unknown) => { if (el) (el as { session: unknown }).session = session }
const selected = computed(() => {
  const key = /^#\/(?:recipe|cook)\/([^?]+)/.exec(route.value)?.[1]
  // A recipe added on this device is keyed by its address once it is stored; the key in the link keeps naming it here.
  const now = key && book.value?.recipes.currentKey(decodeURIComponent(key))
  return now && book.value?.rows.value?.find((row) => row.key === now)
})
const cooking = computed(() => route.value.startsWith('#/cook/'))
const title = computed(() => {
  const name = book.value?.name.trim() ?? ''
  return /family$/i.test(name) ? `The ${name} cookbook` : 'The family cookbook'
})
</script>

<template>
  <main v-if="opening" class="page" aria-busy="true"></main>

  <main v-else-if="!book || lost" class="page signed-out">
    <h1>The family cookbook</h1>
    <p class="lede">
      Keep the family’s recipes, change how many they serve, and cook one step at a time. The recipes live in your own
      Hypersona. This app has no server of its own.
    </p>
    <div style="margin: 28px 0">
      <p v-if="note" class="note" role="status">{{ note }}</p>
      <hypersona-connect :ref="connect" @hypersona-connect-error="notConnected"></hypersona-connect>
    </div>
    <div class="ask">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></svg>
      <span>Got a handwritten card? Connect your assistant to Hypersona and give it a photo. It adds the recipe here and
        keeps the card beside it.</span>
    </div>
    <footer class="foot"><a href="https://github.com/hypersona-org/cookbook-demo">Source on GitHub</a></footer>
  </main>

  <template v-else>
    <RecipeView v-if="selected && !cooking" :book="book" :row="selected" />
    <HomeView v-else :book="book" :title="title" @add="adding = true" />
    <CookMode v-if="selected && cooking" :book="book" :row="selected" />
    <AddRecipe v-if="adding" :book="book" @close="adding = false" />
  </template>
</template>
