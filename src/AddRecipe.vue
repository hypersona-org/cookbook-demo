<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { parseIngredient, type Cookbook } from './cookbook'

const props = defineProps<{ book: Cookbook }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const name = ref('')
const servings = ref(4)
const minutes = ref<number>()
const source = ref('')
const categories = ref('')
const ingredients = ref('')
const steps = ref('')
const photo = ref<File>()
const card = ref<File>()
const saving = ref(false)
const problem = ref('')

onMounted(() => dialog.value?.showModal())
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
const pick = (event: Event) => (event.target as HTMLInputElement).files?.[0]

async function save() {
  saving.value = true
  problem.value = ''
  try {
    // Photos are stored first, as their own files; the recipe links to them.
    const image = photo.value ? await props.book.addPhoto(photo.value) : undefined
    const cardImage = card.value ? await props.book.addPhoto(card.value) : undefined
    const row = props.book.recipes.insert({
      name: name.value.trim(),
      servings: servings.value,
      ...(minutes.value ? { minutes: minutes.value } : {}),
      ...(source.value.trim() ? { source: source.value.trim() } : {}),
      ...(lines(categories.value.replaceAll(',', '\n')).length ? { categories: lines(categories.value.replaceAll(',', '\n')) } : {}),
      ingredients: lines(ingredients.value).map((text, i) => parseIngredient(text, i + 1)),
      steps: lines(steps.value).map((text, i) => ({ text, position: i + 1 })),
      ...(image ? { image } : {}),
      ...(cardImage ? { card: cardImage } : {}),
      dateCreated: new Date().toISOString(),
    })
    emit('close')
    location.hash = `#/recipe/${encodeURIComponent(row.key)}`
  } catch (error) {
    problem.value = error instanceof Error ? error.message : String(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="add-title" @close="emit('close')">
    <form @submit.prevent="save">
      <h2 id="add-title">Add a recipe</h2>
      <p class="hint">Quicker: give your agent a photo of the card and say "Add this to my cookbook". It fills all of this in.</p>
      <label>Name<input v-model="name" required minlength="1" placeholder="Waterzooi" /></label>
      <div class="row">
        <label>Serves<input v-model.number="servings" type="number" min="1" required /></label>
        <label>Minutes<input v-model.number="minutes" type="number" min="1" placeholder="60" /></label>
      </div>
      <div class="row">
        <label>Where it came from<input v-model="source" placeholder="Oma Jeanne's card" /></label>
        <label>Kinds, separated by commas<input v-model="categories" placeholder="Soups, Weeknight" /></label>
      </div>
      <label>Ingredients, one per line<textarea v-model="ingredients" rows="5" placeholder="2 chicken legs&#10;3 leeks, in rings&#10;40 g butter"></textarea></label>
      <label>Steps, one per line<textarea v-model="steps" rows="5" placeholder="Soften the leeks in the butter, about 10 minutes."></textarea></label>
      <div class="row">
        <label>Photo of the dish<input type="file" accept="image/*" @change="photo = pick($event)" /></label>
        <label>Photo of the card<input type="file" accept="image/*" @change="card = pick($event)" /></label>
      </div>
      <p v-if="problem" class="note" style="background: var(--accent-soft); color: var(--accent)">{{ problem }}</p>
      <div class="actions">
        <button class="secondary" type="button" @click="emit('close')">Cancel</button>
        <button class="primary" type="submit" :disabled="saving">{{ saving ? 'Storing photos…' : 'Add recipe' }}</button>
      </div>
    </form>
  </dialog>
</template>
