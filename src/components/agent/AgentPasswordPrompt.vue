<script setup>
import { ref, computed } from 'vue'
import { ElNotification } from 'element-plus'
import { useAgentAuthStore } from '@/stores/agentAuth'

const store = useAgentAuthStore()
const show = computed(() => !!store.agent?.must_change_password)

const modal = ref(false)
const saving = ref(false)
const form = ref({ password: '', confirm: '' })
const error = ref('')

const submit = async () => {
  error.value = ''
  if (form.value.password.length < 8) {
    error.value = 'Use at least 8 characters'
    return
  }
  if (form.value.password !== form.value.confirm) {
    error.value = 'Passwords do not match'
    return
  }
  saving.value = true
  try {
    await store.changePassword(form.value.password)
    ElNotification({ title: 'Password updated', message: 'Use your new password next time you sign in.', type: 'success' })
    modal.value = false
    form.value = { password: '', confirm: '' }
  } catch (err) {
    error.value = err.message || 'Could not update password'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <transition name="ag-fade">
      <div
        v-if="show"
        class="mx-4 lg:mx-8 mt-4 rounded-xl border border-[#f3caca] bg-[var(--ag-red-soft)] px-4 py-3 flex flex-wrap items-center gap-3 text-sm"
      >
        <i class="fa-solid fa-shield-halved text-[var(--ag-red)]"></i>
        <p class="flex-1 min-w-[200px]">
          Your password is currently your phone number. Set a new one to keep your account secure.
        </p>
        <button class="ag-btn !py-2 !px-4" @click="modal = true">Change password</button>
      </div>
    </transition>

    <transition name="ag-fade">
      <div v-if="modal" class="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" @click.self="modal = false">
        <transition name="ag-rise" appear>
          <div class="ag-card w-full max-w-md p-6">
            <span class="ag-bar"></span>
            <h2 class="text-lg font-extrabold">Set a new password</h2>
            <p class="text-sm text-[var(--ag-muted)] mt-1">You'll use this with your email from now on.</p>

            <div class="space-y-3 mt-5">
              <input v-model="form.password" type="password" class="ag-input" placeholder="New password" autocomplete="new-password" />
              <input
                v-model="form.confirm"
                type="password"
                class="ag-input"
                placeholder="Confirm new password"
                autocomplete="new-password"
                @keyup.enter="submit"
              />
              <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
            </div>

            <div class="flex justify-end gap-2 mt-6">
              <button class="ag-btn-ghost" @click="modal = false">Later</button>
              <button class="ag-btn" :disabled="saving" @click="submit">
                <i v-if="saving" class="fa-solid fa-spinner fa-spin"></i>
                Save password
              </button>
            </div>
          </div>
        </transition>
      </div>
    </transition>
  </div>
</template>
