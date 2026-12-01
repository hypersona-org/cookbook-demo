<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import type { Cookbook } from './cookbook'

const props = defineProps<{ book: Cookbook, iri?: string, alt: string, letter?: string }>()
const url = ref<string>()
watchEffect(async () => { url.value = await props.book.image(props.iri) })
</script>

<template>
  <img v-if="url" :src="url" :alt="alt" />
  <div v-else class="placeholder" role="img" :aria-label="alt">{{ letter }}</div>
</template>
