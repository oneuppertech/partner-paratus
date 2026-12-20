<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AOS from 'aos'
import 'aos/dist/aos.css'
import '@/assets/agent-theme.css'
import paratus from '@/assets/paratus-logo.jpeg'
import { useAgentAuthStore } from '@/stores/agentAuth'
import { initials } from '@/utils/agentHelpers'
import AgentChatSupport from '@/components/agent/AgentChatSupport.vue'
import AgentPasswordPrompt from '@/components/agent/AgentPasswordPrompt.vue'

const store = useAgentAuthStore()
const route = useRoute()
const router = useRouter()

const drawer = ref(false)
const menu = ref(false)

const nav = [
  { to: { name: 'agent-dashboard' }, label: 'Dashboard', icon: 'fa-solid fa-gauge-high' },
  { to: { name: 'agent-portfolio' }, label: 'Customers and loans', icon: 'fa-solid fa-folder-open' }
]

const logout = async () => {
  await store.logout()
  router.replace({ name: 'agent-login' })
}

watch(() => route.path, () => (drawer.value = false))

onMounted(() => {
  AOS.init({ duration: 700, easing: 'ease-out-cubic', once: true, offset: 30 })
})

// Children render async data; re-measure after each page transition
const onPageEnter = () => AOS.refreshHard()
</script>

<template>
  <div class="ag-root min-h-screen bg-[var(--ag-bg)] flex">
    <transition name="ag-fade">
      <div v-if="drawer" class="fixed inset-0 z-30 bg-black/40 lg:hidden" @click="drawer = false"></div>
    </transition>

    <!-- Sidebar -->
    <aside
      class="fixed lg:sticky top-0 z-40 h-screen w-64 shrink-0 bg-white border-r border-[var(--ag-line)] flex flex-col transition-transform duration-300"
      :class="drawer ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
    >
      <div class="px-5 pt-5 pb-4">
        <img :src="paratus" alt="Paratus" class="h-14 w-auto object-contain" />
      </div>

      <nav class="px-3 mt-2 space-y-1.5 flex-1">
        <router-link
          v-for="item in nav"
          :key="item.label"
          :to="item.to"
          class="ag-nav"
          active-class="ag-nav-active"
        >
          <i :class="item.icon" class="w-5 text-center"></i>
          {{ item.label }}
        </router-link>
      </nav>

      <div class="p-4 m-3 rounded-xl bg-[var(--ag-red-soft)] border border-[#f3caca]">
        <p class="text-sm font-bold">Need a hand?</p>
        <p class="text-xs text-[var(--ag-muted)] mt-1">Use the chat button to reach admin or staff on WhatsApp.</p>
      </div>
    </aside>

    <div class="flex-1 min-w-0 flex flex-col">
      <!-- Topbar -->
      <header
        class="sticky top-0 z-20 h-16 px-4 lg:px-8 flex items-center gap-3 bg-white/85 backdrop-blur border-b border-[var(--ag-line)]"
      >
        <button class="lg:hidden h-10 w-10 rounded-lg hover:bg-[var(--ag-red-soft)] transition" aria-label="Open menu" @click="drawer = true">
          <i class="fa-solid fa-bars"></i>
        </button>
        <span class="ag-display text-sm text-[var(--ag-red)] hidden sm:block">Agent portal</span>

        <div class="ml-auto relative">
          <button class="flex items-center gap-3 rounded-full pl-1 pr-3 py-1 hover:bg-[var(--ag-red-soft)] transition" @click="menu = !menu">
            <span class="h-9 w-9 rounded-full ag-grad text-white text-sm font-bold flex items-center justify-center">
              {{ initials(store.agent?.full_name) }}
            </span>
            <span class="hidden sm:block text-left leading-tight">
              <span class="block text-sm font-bold">{{ store.agent?.full_name }}</span>
              <span class="block text-xs text-[var(--ag-muted)]">{{ store.agent?.email }}</span>
            </span>
            <i class="fa-solid fa-chevron-down text-xs text-[var(--ag-muted)]"></i>
          </button>

          <transition name="ag-rise">
            <div v-if="menu" class="absolute right-0 mt-2 w-48 ag-card p-1.5" @click="menu = false">
              <button class="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-[var(--ag-red-dark)] hover:bg-[var(--ag-red-soft)] transition" @click="logout">
                <i class="fa-solid fa-right-from-bracket mr-2"></i> Sign out
              </button>
            </div>
          </transition>
        </div>
      </header>

      <AgentPasswordPrompt />

      <main class="p-4 lg:p-8 flex-1">
        <router-view v-slot="{ Component, route: r }">
          <transition name="ag-page" mode="out-in" @after-enter="onPageEnter">
            <component :is="Component" :key="r.path" />
          </transition>
        </router-view>
      </main>
    </div>

    <AgentChatSupport />
  </div>
</template>
