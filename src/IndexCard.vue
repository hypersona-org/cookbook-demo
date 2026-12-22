<script setup lang="ts">
import { computed } from 'vue'
import { firstLines, type Recipe } from './cookbook'

/** A recipe without a photo shows its own card: the first lines of what goes in, or its letter when it has none yet. */
const props = defineProps<{ recipe: Recipe, paper: string, blank?: boolean }>()
const lines = computed(() => (props.blank ? [] : firstLines(props.recipe)))
const letter = computed(() => (props.blank ? '' : [...props.recipe.name.trim()][0]))
</script>

<template>
  <!-- The name is in the card's heading and the ingredients are on the recipe's page, so a screen reader skips this. -->
  <div class="index" :class="[paper, { bare: lines.length === 0 }]" aria-hidden="true">
    <div class="paper">
      <span v-for="(text, i) in lines" :key="i" class="written">{{ text }}</span>
    </div>
    <span class="letter">{{ letter }}</span>
  </div>
</template>
