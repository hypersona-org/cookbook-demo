<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import type { Cookbook } from './cookbook'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ book: Cookbook, iri?: string, alt: string }>()
const url = ref<string>()
const loading = ref(!!props.iri)
watchEffect(async (onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })
  loading.value = !!props.iri
  const found = await props.book.image(props.iri)
  if (stale) return
  url.value = found
  loading.value = false
})
</script>

<template>
  <img v-if="url" v-bind="$attrs" :src="url" :alt="alt" />
  <!-- What stands in for a photo that is not there, still loading, or could not be read. -->
  <slot v-else :loading="loading">
    <div class="placeholder" role="img" :aria-label="alt" v-bind="$attrs" />
  </slot>
</template>
