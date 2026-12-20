<script setup lang="ts">
const props = defineProps<{ forced: boolean }>()
const emit = defineEmits<{ close: [] }>()

const auth = useAuth()
const toast = useToast()
const dialog = ref<HTMLDialogElement | null>(null)
const current = ref('')
const next = ref('')
const repeat = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  if (next.value !== repeat.value) {
    error.value = 'Las contraseñas nuevas no coinciden.'
    return
  }
  busy.value = true
  error.value = await auth.changePassword(current.value, next.value)
  busy.value = false
  if (error.value) return
  toast.success('Contraseña cambiada.')
  dialog.value?.close()
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="password-title" @close="emit('close')" @cancel="props.forced && $event.preventDefault()">
    <h2 id="password-title">{{ forced ? 'Elige una contraseña nueva' : 'Cambiar contraseña' }}</h2>
    <p v-if="forced" class="px-4 text-sm text-fg-2">Bienvenido a Sonoteca. Estás usando la contraseña inicial: cámbiala para continuar.</p>
    <form class="flex flex-col gap-3 px-4 py-3" @submit.prevent="submit">
      <label class="flex flex-col gap-1 text-sm text-fg-2">Contraseña actual
        <input v-model="current" class="input" type="password" autocomplete="current-password" required autofocus>
      </label>
      <label class="flex flex-col gap-1 text-sm text-fg-2">Contraseña nueva (mínimo 8 caracteres)
        <input v-model="next" class="input" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>
      </label>
      <label class="flex flex-col gap-1 text-sm text-fg-2">Repite la contraseña nueva
        <input v-model="repeat" class="input" type="password" autocomplete="new-password" required>
      </label>
      <p v-if="error" role="alert" class="err text-sm">{{ error }}</p>
      <div class="flex justify-end gap-2">
        <button v-if="!forced" type="button" class="btn" :disabled="busy" @click="dialog?.close()">Cancelar</button>
        <button type="submit" class="btn btn-accent" :disabled="busy">Guardar</button>
      </div>
    </form>
  </dialog>
</template>
