<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import Icon from './Icon.vue'
import { nameAndNote, timeOf } from './earlier'
import { amount, kindsUsed, parseAmount, parseIngredient, type Cookbook } from './cookbook'

const props = defineProps<{ book: Cookbook }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()

// Rows carry an id of their own, so a row keeps its fields and focus while the list is reordered.
let ids = 0
const id = () => ++ids
interface IngredientRow { id: number, amount: string, unit: string, name: string }
interface UtensilRow { id: number, name: string }
interface StepRow { id: number, text: string, minutes?: number, photo?: File, preview?: string }

const name = ref('')
const servings = ref(4)
const minutes = ref<number>()
const source = ref('')
const kinds = ref<string[]>([])
const kindDraft = ref('')
const dish = ref<File>()
const dishPreview = ref<string>()
const ingredients = ref<IngredientRow[]>([{ id: id(), amount: '', unit: '', name: '' }])
const utensils = ref<UtensilRow[]>([{ id: id(), name: '' }])
const steps = ref<StepRow[]>([{ id: id(), text: '' }])
const saving = ref(false)
const problem = ref('')

const suggestions = computed(() =>
  kindsUsed(props.book.rows.value.map((r) => r.data)).filter((k) => !kinds.value.includes(k)).slice(0, 6))

onMounted(() => dialog.value?.showModal())
const previews: string[] = []
const preview = (file: File) => { const url = URL.createObjectURL(file); previews.push(url); return url }
onUnmounted(() => previews.forEach((url) => URL.revokeObjectURL(url)))

// Kinds: Enter or a comma adds what is typed, Backspace in an empty field takes the last one off.
function addKind(text = kindDraft.value) {
  for (const kind of text.split(',').map((k) => k.trim()).filter(Boolean)) {
    if (!kinds.value.some((k) => k.toLowerCase() === kind.toLowerCase())) kinds.value.push(kind)
  }
  kindDraft.value = ''
}
function onKindKey(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addKind() }
  if (event.key === 'Backspace' && kindDraft.value === '') kinds.value.pop()
}

// Photos
const imageOf = (files: FileList | null | undefined) => [...(files ?? [])].find((f) => f.type.startsWith('image/'))
function setDish(file: File | undefined) {
  if (!file) return
  dish.value = file
  dishPreview.value = preview(file)
}
const dropping = ref(false)
function onDrop(event: DragEvent) {
  dropping.value = false
  setDish(imageOf(event.dataTransfer?.files))
}
function setStepPhoto(step: StepRow, file: File | undefined) {
  if (!file) return
  step.photo = file
  step.preview = preview(file)
}

// A step's field grows with its text, where the browser does not size it by its content already.
function grow(event: Event) {
  const area = event.target as HTMLTextAreaElement
  if (CSS.supports('field-sizing', 'content')) return
  area.style.height = 'auto'
  area.style.height = `${area.scrollHeight}px`
}
onMounted(() => document.querySelectorAll<HTMLTextAreaElement>('.step textarea').forEach((area) => grow({ target: area } as unknown as Event)))

// Lists: add a row and put the cursor in it, remove one, and reorder by dragging the grip or with the arrow keys.
async function focusRow(list: string, rowId: number) {
  await nextTick()
  document.querySelector<HTMLElement>(`[data-list="${list}"] [data-row="${rowId}"] [data-first]`)?.focus()
}
function add<T extends { id: number }>(list: T[], row: T, key: string, after?: number) {
  const at = after === undefined ? list.length : list.findIndex((r) => r.id === after) + 1
  list.splice(at, 0, row)
  void focusRow(key, row.id)
}
function remove<T extends { id: number }>(list: T[], row: T) {
  list.splice(list.indexOf(row), 1)
}
function moveRow<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length || from === to) return
  const [row] = list.splice(from, 1)
  list.splice(to, 0, row)
}
// The drag follows the pointer on the window, since the row (and its grip) moves in the page while it is dragged.
const dragging = reactive<{ id?: number }>({})
let stopDrag: (() => void) | undefined
onUnmounted(() => stopDrag?.())
function startDrag<T extends { id: number }>(event: PointerEvent, list: T[], key: string, rowId: number) {
  if (event.button !== 0) return
  event.preventDefault()
  dragging.id = rowId
  const follow = (move: PointerEvent) => {
    const over = document.elementsFromPoint(move.clientX, move.clientY)
      .map((el) => el.closest<HTMLElement>(`[data-list="${key}"] [data-row]`)).find(Boolean)
    const target = over ? list.findIndex((r) => r.id === Number(over.dataset.row)) : -1
    if (target >= 0) moveRow(list, list.findIndex((r) => r.id === rowId), target)
  }
  const stop = () => {
    dragging.id = undefined
    stopDrag = undefined
    removeEventListener('pointermove', follow)
    removeEventListener('pointerup', stop)
    removeEventListener('pointercancel', stop)
  }
  stopDrag = stop
  addEventListener('pointermove', follow)
  addEventListener('pointerup', stop)
  addEventListener('pointercancel', stop)
}
function onGripKey<T extends { id: number }>(event: KeyboardEvent, list: T[], row: T, key: string) {
  const at = list.indexOf(row)
  if (event.key === 'ArrowUp') { event.preventDefault(); moveRow(list, at, at - 1) }
  else if (event.key === 'ArrowDown') { event.preventDefault(); moveRow(list, at, at + 1) }
  else return
  void nextTick(() => document.querySelector<HTMLElement>(`[data-list="${key}"] [data-row="${row.id}"] .grip`)?.focus())
}

// Pasting several lines into a row makes a row of each, so a recipe copied from elsewhere goes in at once.
function pasteIngredients(event: ClipboardEvent, row: IngredientRow) {
  const lines = (event.clipboardData?.getData('text') ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length < 2) return
  event.preventDefault()
  const rows = lines.map((text) => {
    const parsed = parseIngredient(text, 0)
    return { id: id(), amount: parsed.amount === undefined ? '' : amount(parsed.amount), unit: parsed.unit ?? '', name: [parsed.name, parsed.note].filter(Boolean).join(', ') }
  })
  const at = ingredients.value.indexOf(row)
  ingredients.value.splice(at, row.name || row.amount ? 0 : 1, ...rows)
}
function pasteSteps(event: ClipboardEvent, row: StepRow) {
  const lines = (event.clipboardData?.getData('text') ?? '').split('\n').map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean)
  if (lines.length < 2) return
  event.preventDefault()
  steps.value.splice(steps.value.indexOf(row), row.text ? 0 : 1, ...lines.map((text) => ({ id: id(), text })))
}

// Escape, Cancel and the cross ask first once something is filled in, so a long recipe is not lost to one key.
const started = () => [name.value, source.value, kindDraft.value, ...ingredients.value.map((i) => i.name + i.amount), ...utensils.value.map((u) => u.name), ...steps.value.map((s) => s.text)]
  .some((text) => text.trim() !== '') || !!minutes.value || !!dish.value || kinds.value.length > 0 || steps.value.some((s) => s.photo)
const mayLeave = () => !started() || confirm('Close without adding this recipe?')
function leave() {
  if (mayLeave()) emit('close')
}
// A browser lets a page hold back only the first of its own requests to close a dialog (Escape, or Back on a phone).
// So Escape is taken here before it becomes one, and a dialog the browser closed anyway opens again on a "no".
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.isComposing) return
  event.preventDefault()
  leave()
}
function onCancel(event: Event) {
  if (!event.cancelable) return // the dialog closes whatever happens here: onClosed asks
  event.preventDefault()
  leave()
}
function onClosed() {
  if (mayLeave()) emit('close')
  else dialog.value?.showModal()
}

async function save() {
  if (!name.value.trim()) return
  addKind()
  saving.value = true
  problem.value = ''
  try {
    // Photos are stored first, as their own files; the recipe links to them. The cookbook may only read and add
    // photos, so a photo stored for a recipe that then fails to save stays in the journal, where Chronicle shows it.
    const kept = steps.value.filter((s) => s.text.trim())
    const [image, ...stepImages] = await Promise.all([
      dish.value ? props.book.addPhoto(dish.value) : undefined,
      ...kept.map((s) => (s.photo ? props.book.addPhoto(s.photo) : undefined)),
    ])
    const listed = ingredients.value.filter((i) => i.name.trim())
    const tools = utensils.value.filter((u) => u.name.trim())
    const row = props.book.add({
      name: name.value.trim(),
      servings: servings.value,
      ...(minutes.value ? { totalTime: timeOf(minutes.value) } : {}),
      ...(source.value.trim() ? { source: source.value.trim() } : {}),
      ...(kinds.value.length ? { categories: [...kinds.value] } : {}),
      ingredients: listed.map((i, at) => {
        const value = parseAmount(i.amount)
        return { ...nameAndNote(i.name.trim()), position: at + 1, ...(value ? { amount: value } : {}), ...(i.unit.trim() ? { unit: i.unit.trim() } : {}) }
      }),
      utensils: tools.map((u, at) => ({ name: u.name.trim(), position: at + 1 })),
      steps: kept.map((s, at) => ({
        text: s.text.trim(), position: at + 1,
        ...(s.minutes ? { time: timeOf(s.minutes) } : {}),
        ...(stepImages[at] ? { image: stepImages[at] } : {}),
      })),
      ...(image ? { image: [image] } : {}),
      createdAt: new Date().toISOString(),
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
  <dialog ref="dialog" class="add" aria-labelledby="add-title" @keydown="onKey" @cancel.self="onCancel" @close.self="onClosed">
    <form class="sheet" @submit.prevent="save">
      <header class="sheet-head">
        <h2 id="add-title">Add a recipe</h2>
        <button class="round close" type="button" aria-label="Close" @click="leave"><Icon name="x" /></button>
      </header>

      <div class="sheet-body">
        <p class="hint"><Icon name="sparkles" />Quicker: give your assistant a photo of the card and say "Add this to my cookbook".</p>

        <div class="basics">
          <div v-if="dishPreview" class="dish">
            <img :src="dishPreview" alt="The dish" />
            <label class="pill"><Icon name="camera" />Change photo
              <input class="hidden" type="file" accept="image/*" @change="setDish(imageOf(($event.target as HTMLInputElement).files))" />
            </label>
          </div>
          <label v-else class="dish drop" :class="{ over: dropping }"
            @dragover.prevent="dropping = true" @dragleave="dropping = false" @drop.prevent="onDrop">
            <span class="drop-icon"><Icon name="image" /></span>
            <strong>Add a photo of the dish</strong>
            <span>Drop it here or choose one</span>
            <input class="hidden" type="file" accept="image/*" @change="setDish(imageOf(($event.target as HTMLInputElement).files))" />
          </label>

          <div class="fields">
            <label class="field">Name<input v-model="name" class="fill" autofocus required minlength="1" placeholder="Waterzooi" autocomplete="off" /></label>
            <div class="pair">
              <div class="field">
                <span id="serves">Serves</span>
                <div class="fill stepper-field" role="group" aria-labelledby="serves">
                  <Icon name="users" />
                  <span class="grow"></span>
                  <button class="mini" type="button" aria-label="Fewer servings" :disabled="servings <= 1" @click="servings--"><Icon name="minus" /></button>
                  <span class="count" aria-live="polite">{{ servings }}</span>
                  <button class="mini" type="button" aria-label="More servings" @click="servings++"><Icon name="plus" /></button>
                </div>
              </div>
              <label class="field">Minutes
                <span class="fill with-icon"><Icon name="clock" /><input v-model.number="minutes" type="number" min="1" inputmode="numeric" placeholder="60" /></span>
              </label>
            </div>
            <label class="field">Where it came from
              <span class="fill with-icon"><Icon name="book" /><input v-model="source" placeholder="Oma Jeanne's card" /></span>
            </label>
          </div>
        </div>

        <section class="part" aria-labelledby="kinds-title">
          <h3 id="kinds-title"><Icon name="tag" />Categories</h3>
          <div class="fill tags" @click="($event.currentTarget as HTMLElement).querySelector('input')?.focus()">
            <span v-for="k in kinds" :key="k" class="tagchip">{{ k }}
              <button type="button" :aria-label="`Remove ${k}`" @click.stop="kinds = kinds.filter((x) => x !== k)"><Icon name="x" /></button>
            </span>
            <input v-model="kindDraft" aria-labelledby="kinds-title" placeholder="Add a category…" @keydown="onKindKey" @blur="addKind()" />
          </div>
          <div v-if="suggestions.length" class="used">
            <span>Used before</span>
            <button v-for="k in suggestions" :key="k" class="suggest" type="button" @click="addKind(k)"><Icon name="plus" />{{ k }}</button>
          </div>
        </section>

        <section class="part" aria-labelledby="ingredients-title">
          <h3 id="ingredients-title"><Icon name="carrot" />Ingredients <small>for {{ servings }}, drag to reorder</small></h3>
          <ul class="rows" data-list="ingredients">
            <li v-for="(i, at) in ingredients" :key="i.id" class="row ingredient" :data-row="i.id" :class="{ lifted: dragging.id === i.id }">
              <button class="grip" type="button" :aria-label="`Move ingredient ${at + 1}, use the arrow keys`"
                @pointerdown="startDrag($event, ingredients, 'ingredients', i.id)" @keydown="onGripKey($event, ingredients, i, 'ingredients')"><Icon name="grip" /></button>
              <input v-model="i.amount" data-first class="fill" inputmode="decimal" placeholder="2" :aria-label="`Amount of ingredient ${at + 1}`" />
              <input v-model="i.unit" class="fill" placeholder="unit" :aria-label="`Unit of ingredient ${at + 1}`" />
              <input v-model="i.name" class="fill" placeholder="chicken legs" :aria-label="`Ingredient ${at + 1}`"
                @keydown.enter.prevent="add(ingredients, { id: id(), amount: '', unit: '', name: '' }, 'ingredients', i.id)"
                @paste="pasteIngredients($event, i)" />
              <button class="bin" type="button" :aria-label="`Remove ingredient ${at + 1}`" @click="remove(ingredients, i)"><Icon name="trash" /></button>
            </li>
          </ul>
          <button class="block" type="button" @click="add(ingredients, { id: id(), amount: '', unit: '', name: '' }, 'ingredients')"><Icon name="plus" />Add an ingredient</button>
        </section>

        <section class="part" aria-labelledby="utensils-title">
          <h3 id="utensils-title"><Icon name="utensils" />Utensils <small>what to have ready</small></h3>
          <ul class="rows" data-list="utensils">
            <li v-for="(u, at) in utensils" :key="u.id" class="row utensil" :data-row="u.id" :class="{ lifted: dragging.id === u.id }">
              <button class="grip" type="button" :aria-label="`Move utensil ${at + 1}, use the arrow keys`"
                @pointerdown="startDrag($event, utensils, 'utensils', u.id)" @keydown="onGripKey($event, utensils, u, 'utensils')"><Icon name="grip" /></button>
              <input v-model="u.name" data-first class="fill" placeholder="Large pot" :aria-label="`Utensil ${at + 1}`"
                @keydown.enter.prevent="add(utensils, { id: id(), name: '' }, 'utensils', u.id)" />
              <button class="bin" type="button" :aria-label="`Remove utensil ${at + 1}`" @click="remove(utensils, u)"><Icon name="trash" /></button>
            </li>
          </ul>
          <button class="block" type="button" @click="add(utensils, { id: id(), name: '' }, 'utensils')"><Icon name="plus" />Add a utensil</button>
        </section>

        <section class="part" aria-labelledby="steps-title">
          <h3 id="steps-title"><Icon name="list" />Steps <small>drag to reorder, a photo helps on the tricky ones</small></h3>
          <ol class="rows" data-list="steps">
            <li v-for="(s, at) in steps" :key="s.id" class="row step" :data-row="s.id" :class="{ lifted: dragging.id === s.id }">
              <div class="handle">
                <button class="grip" type="button" :aria-label="`Move step ${at + 1}, use the arrow keys`"
                  @pointerdown="startDrag($event, steps, 'steps', s.id)" @keydown="onGripKey($event, steps, s, 'steps')"><Icon name="grip" /></button>
                <span class="n" aria-hidden="true">{{ at + 1 }}</span>
              </div>
              <div class="step-body">
                <textarea v-model="s.text" data-first class="fill" rows="1" @input="grow" :aria-label="`Step ${at + 1}`"
                  placeholder="Soften the leeks in the butter over low heat, about 10 minutes." @paste="pasteSteps($event, s)"></textarea>
                <div class="step-meta">
                  <label class="meta-chip" :class="{ set: s.minutes }"><Icon name="clock" />
                    <input v-model.number="s.minutes" type="number" min="1" inputmode="numeric" placeholder="–" :aria-label="`Minutes for step ${at + 1}`" />min
                  </label>
                  <label v-if="!s.preview" class="meta-chip outline"><Icon name="camera" />Add a photo
                    <input class="hidden" type="file" accept="image/*" @change="setStepPhoto(s, imageOf(($event.target as HTMLInputElement).files))" />
                  </label>
                </div>
                <div v-if="s.preview" class="step-photo">
                  <img :src="s.preview" :alt="`How step ${at + 1} looks`" />
                  <button class="round" type="button" :aria-label="`Remove the photo of step ${at + 1}`" @click="s.photo = undefined; s.preview = undefined"><Icon name="x" /></button>
                </div>
              </div>
              <button class="bin" type="button" :aria-label="`Remove step ${at + 1}`" @click="remove(steps, s)"><Icon name="trash" /></button>
            </li>
          </ol>
          <button class="block" type="button" @click="add(steps, { id: id(), text: '' }, 'steps')"><Icon name="plus" />Add a step</button>
        </section>

        <p v-if="problem" class="note problem" role="alert">{{ problem }}</p>
      </div>

      <footer class="sheet-foot">
        <span>Only the name is needed. The rest can wait.</span>
        <button class="soft" type="button" @click="leave">Cancel</button>
        <button class="solid" type="submit" :disabled="saving || !name.trim()">{{ saving ? 'Saving…' : 'Add recipe' }}</button>
      </footer>
    </form>
  </dialog>
</template>
