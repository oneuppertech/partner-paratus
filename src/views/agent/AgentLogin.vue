<script setup>
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AOS from 'aos'
import 'aos/dist/aos.css'
import '@/assets/agent-theme.css'
import paratus from '@/assets/paratus-logo.jpeg'
import { useAgentAuthStore } from '@/stores/agentAuth'

const store = useAgentAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const secret = ref('')
const showSecret = ref(false)
const loading = ref(false)
const error = ref('')
const shake = ref(false)

const submit = async () => {
  error.value = ''
  if (!email.value.trim() || !secret.value) {
    error.value = 'Enter your email and phone number'
    return
  }
  loading.value = true
  try {
    await store.login(email.value, secret.value)
    router.replace(route.query.redirect || { name: 'agent-dashboard' })
  } catch (err) {
    error.value = err.message || 'Could not sign in'
    shake.value = true
    setTimeout(() => (shake.value = false), 450)
  } finally {
    loading.value = false
  }
}

onMounted(() => AOS.init({ duration: 800, easing: 'ease-out-cubic', once: true }))
</script>

<template>
  <div class="ag-root min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
    <!-- Brand panel -->
    <section class="ag-grad relative overflow-hidden hidden lg:flex flex-col justify-between p-12 text-white">
      <!-- drifting shapes -->
      <div class="absolute -top-16 -right-16 h-72 w-72 rounded-[2rem] bg-white/10" style="--r: 18deg; animation: ag-float 9s ease-in-out infinite"></div>
      <div class="absolute bottom-24 -left-10 h-48 w-48 rounded-[1.5rem] bg-black/15" style="--r: -12deg; animation: ag-float 11s ease-in-out infinite"></div>
      <div class="absolute top-1/2 right-16 h-24 w-24 rounded-2xl border border-white/30" style="--r: 8deg; animation: ag-float 7s ease-in-out infinite"></div>

      <div class="relative" data-aos="fade-down">
        <span class="inline-block bg-white rounded-xl px-5 py-3">
          <img :src="paratus" alt="Paratus" class="h-10 w-auto object-contain" />
        </span>
      </div>

      <div class="relative max-w-md">
        <span class="block h-1.5 w-12 bg-white mb-5" data-aos="fade-right"></span>
        <h1 class="ag-display text-3xl leading-snug" data-aos="fade-right" data-aos-delay="100">
          Your customers and loans, in one place.
        </h1>
        <p class="mt-5 text-red-100 leading-relaxed" data-aos="fade-right" data-aos-delay="200">
          Spot Loans, Credit Facility & PoF and download your reports. Need to settle a payment? Message the team straight from the portal.
        </p>
      </div>

      <p class="relative text-sm text-red-100" data-aos="fade-up" data-aos-delay="300">Paratus agent portal</p>
    </section>

    <!-- Form -->
    <section class="flex flex-col justify-center px-6 py-10 sm:px-14">
      <div class="lg:hidden mb-8 flex justify-center" data-aos="fade-down">
        <img :src="paratus" alt="Paratus" class="h-14 w-auto object-contain" />
      </div>

      <div class="w-full max-w-md mx-auto" :class="{ 'ag-shake': shake }">
        <span class="ag-bar" data-aos="fade-up"></span>
        <h2 class="text-2xl font-extrabold" data-aos="fade-up" data-aos-delay="60">Sign in</h2>
        <p class="text-sm text-[var(--ag-muted)] mt-1" data-aos="fade-up" data-aos-delay="120">
          Use your email and the phone number we have on file.
        </p>

        <form class="mt-8 space-y-5" novalidate @submit.prevent="submit">
          <div data-aos="fade-up" data-aos-delay="180">
            <label for="ag-email" class="block text-sm font-bold mb-1.5">Email</label>
            <div class="relative">
              <i class="fa-regular fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ag-muted)]"></i>
              <input
                id="ag-email"
                v-model="email"
                type="email"
                autocomplete="username"
                class="ag-input !pl-11"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div data-aos="fade-up" data-aos-delay="240">
            <label for="ag-secret" class="block text-sm font-bold mb-1.5">Phone number</label>
            <div class="relative">
              <i class="fa-solid fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ag-muted)]"></i>
              <input
                id="ag-secret"
                v-model="secret"
                :type="showSecret ? 'text' : 'password'"
                autocomplete="current-password"
                class="ag-input !pl-11 !pr-12"
                placeholder="0803 000 0000"
              />
              <button
                type="button"
                class="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg text-[var(--ag-muted)] hover:bg-[var(--ag-red-soft)] transition"
                :aria-label="showSecret ? 'Hide' : 'Show'"
                @click="showSecret = !showSecret"
              >
                <i :class="showSecret ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'"></i>
              </button>
            </div>
            <p class="text-xs text-[var(--ag-muted)] mt-1.5">If you've set your own password, enter that instead.</p>
          </div>

          <transition name="ag-fade">
            <p v-if="error" class="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{{ error }}</p>
          </transition>

          <button type="submit" class="ag-btn w-full !py-3.5" :disabled="loading" data-aos="fade-up" data-aos-delay="300">
            <i v-if="loading" class="fa-solid fa-spinner fa-spin"></i>
            {{ loading ? 'Signing in' : 'Sign in' }}
          </button>
        </form>
      </div>
    </section>
  </div>
</template>
