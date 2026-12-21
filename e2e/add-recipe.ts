import { createApp, h, ref } from 'vue'
import AddRecipe from '../src/AddRecipe.vue'
import type { Cookbook } from '../src/cookbook'
import '../src/style.css'

// The dialog with an empty cookbook that keeps nothing. "Closed" shows once the dialog asked to be closed.
const book = { rows: ref([]) } as unknown as Cookbook
const open = ref(true)
createApp({ render: () => open.value ? h(AddRecipe, { book, onClose: () => { open.value = false } }) : h('p', 'Closed') }).mount('#app')
