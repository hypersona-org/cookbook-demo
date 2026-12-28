<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Cookbook } from './cookbook'

/** Asks for the shared Recipe once, and then offers to move the recipes that still have the cookbook's own kind. */
const props = defineProps<{ book: Cookbook }>()
const later = ref(false)
const problem = ref('')
const count = computed(() => props.book.movable.value)
const staying = computed(() => props.book.staying.value)
const recipes = (n: number) => `${n} recipe${n === 1 ? '' : 's'}`
const moving = computed(() => props.book.moving.value)
const running = computed(() => moving.value !== undefined && !moving.value.stopped)
const asking = ref(false)
const ask = async () => {
  asking.value = true
  problem.value = ''
  await props.book.ask().catch(() => { problem.value = 'Hypersona didn’t answer. Try again when you’re online.' })
  asking.value = false
}
</script>

<template>
  <section v-if="book.access.value === 'ask'" class="shared" aria-labelledby="shared-title">
    <div>
      <h2 id="shared-title">Allow Cookbook to save recipes the new way</h2>
      <p>Cookbook now saves recipes in a kind that other apps can use too, if you let them. Hypersona asks you once, and then you can add recipes<template v-if="book.rows.value.length"> again. Yours stay as they are until you move them</template>.</p>
      <p v-if="problem" role="alert">{{ problem }}</p>
    </div>
    <button class="primary" type="button" :disabled="asking" @click="ask">Continue</button>
  </section>

  <section v-else-if="running" class="shared" role="status">
    <p>Moving your recipes: {{ moving?.done }} of {{ moving?.of }}. Keep this page open.</p>
  </section>

  <section v-else-if="book.access.value === 'given' && count > 0 && !later" class="shared" aria-labelledby="shared-title">
    <div>
      <h2 id="shared-title">{{ moving?.stopped ? 'Not every recipe moved' : `Move ${recipes(count)} to the shared kind` }}</h2>
      <p v-if="moving?.stopped" role="alert">{{ recipes(count) }} still to move. Nothing is lost. Try again when you’re online.</p>
      <p v-else>Then other apps you allow can use {{ count === 1 ? 'it' : 'them' }} too. Cookbook deletes an old recipe only after its copy is saved. A recipe you shared with someone has to be shared again.</p>
      <p v-if="staying">{{ recipes(staying) }} {{ staying === 1 ? 'stays' : 'stay' }} as {{ staying === 1 ? 'it is' : 'they are' }}: another app added something that the copy would lose.</p>
    </div>
    <div class="choices">
      <button class="link" type="button" @click="later = true">Not now</button>
      <button class="primary" type="button" @click="book.move()">{{ moving?.stopped ? 'Try again' : `Move ${recipes(count)}` }}</button>
    </div>
  </section>
</template>
