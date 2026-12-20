
<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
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

// Mandatory notice
const NOTICE_KEY = 'paratus_agent_notice_acknowledged_v1'

const noticeAcknowledged = ref(
  sessionStorage.getItem(NOTICE_KEY) === 'true'
)

const noticeOpen = ref(!noticeAcknowledged.value)

const acknowledgeNotice = () => {
  sessionStorage.setItem(NOTICE_KEY, 'true')
  noticeAcknowledged.value = true
  noticeOpen.value = false
}

// Prevent Escape from dismissing the notice
const preventNoticeDismiss = (event) => {
  if (noticeOpen.value && event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
  }
}

const nav = [
  { to: { name: 'agent-dashboard' }, label: 'Dashboard', icon: 'fa-solid fa-gauge-high' },
  { to: { name: 'agent-portfolio' }, label: 'Customers and loans', icon: 'fa-solid fa-folder-open' }
]

const logout = async () => {
  await store.logout()
  router.replace({ name: 'agent-login' })
}

watch(() => route.path, () => {
  drawer.value = false
})

onMounted(() => {
  AOS.init({
    duration: 700,
    easing: 'ease-out-cubic',
    once: true,
    offset: 30
  })

  window.addEventListener('keydown', preventNoticeDismiss, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', preventNoticeDismiss, true)
})

// Children render async data; re-measure after each page transition
const onPageEnter = () => AOS.refreshHard()
</script>

<template>
  <div class="ag-root min-h-screen bg-[var(--ag-bg)] flex">

    <!-- Main portal -->
    <div
      class="flex min-w-0 flex-1"
      :inert="noticeOpen"
      :aria-hidden="noticeOpen ? 'true' : 'false'"
    >
      <transition name="ag-fade">
        <div
          v-if="drawer"
          class="fixed inset-0 z-30 bg-black/40 lg:hidden"
          @click="drawer = false"
        ></div>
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
          <p class="text-xs text-[var(--ag-muted)] mt-1">
            Use the chat button to reach admin or staff on WhatsApp.
          </p>
        </div>
      </aside>

      <div class="flex-1 min-w-0 flex flex-col">
        <!-- Topbar -->
        <header
          class="sticky top-0 z-20 h-16 px-4 lg:px-8 flex items-center gap-3 bg-white/85 backdrop-blur border-b border-[var(--ag-line)]"
        >
          <button
            class="lg:hidden h-10 w-10 rounded-lg hover:bg-[var(--ag-red-soft)] transition"
            aria-label="Open menu"
            @click="drawer = true"
          >
            <i class="fa-solid fa-bars"></i>
          </button>

          <span class="ag-display text-sm text-[var(--ag-red)] hidden sm:block">
            Agent portal
          </span>

          <div class="ml-auto relative">
            <button
              class="flex items-center gap-3 rounded-full pl-1 pr-3 py-1 hover:bg-[var(--ag-red-soft)] transition"
              @click="menu = !menu"
            >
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
              <div
                v-if="menu"
                class="absolute right-0 mt-2 w-48 ag-card p-1.5"
                @click="menu = false"
              >
                <button
                  class="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-[var(--ag-red-dark)] hover:bg-[var(--ag-red-soft)] transition"
                  @click="logout"
                >
                  <i class="fa-solid fa-right-from-bracket mr-2"></i>
                  Sign out
                </button>
              </div>
            </transition>
          </div>
        </header>

        <AgentPasswordPrompt />

        <main class="p-4 lg:p-8 flex-1">
          <router-view v-slot="{ Component, route: r }">
            <transition
              name="ag-page"
              mode="out-in"
              @after-enter="onPageEnter"
            >
              <component :is="Component" :key="r.path" />
            </transition>
          </router-view>
        </main>
      </div>

      <AgentChatSupport />
    </div>

    <!-- Mandatory notice modal -->
    <Teleport to="body">
      <Transition name="notice-modal">
        <div
          v-if="noticeOpen"
          class="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6"
          role="presentation"
        >
          <!-- Backdrop -->
          <div class="absolute inset-0 bg-slate-950/75 backdrop-blur-md"></div>

          <!-- Modal -->
          <section
            class="notice-panel relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-title"
            aria-describedby="notice-description"
          >
            <!-- Brand header -->
            <div class="px-6 sm:px-8 pt-7 pb-5 text-center border-b border-gray-100">
              <img
                :src="paratus"
                alt="Paratus"
                class="h-12 w-auto object-contain mx-auto mb-5"
              />

              <div class="inline-flex items-center gap-2 rounded-full bg-red-50 text-red-700 px-3 py-1.5 text-[11px] font-extrabold tracking-widest uppercase">
                <i class="fa-solid fa-triangle-exclamation"></i>
                Important notice
              </div>

              <h2
                id="notice-title"
                class="text-xl sm:text-2xl font-extrabold text-slate-900 mt-4"
              >
                Banking Hours & Processing
              </h2>

              <p class="text-sm text-gray-500 mt-2">
                Please read this notice carefully before proceeding.
              </p>
            </div>

            <!-- Notice content -->
            <div class="px-6 sm:px-8 py-6">
              <div
                id="notice-description"
                class="space-y-4 text-sm sm:text-[15px] leading-7 text-slate-600"
              >
                <p class="font-bold text-slate-800">
                  Paratus works with commercial banks to process all PoF
                  bookings, extensions and cancellations.
                </p>

                <p>
                  These activities depend on our banking partners and their
                  operational availability.
                </p>

                <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div class="flex items-start gap-3">
                    <i class="fa-solid fa-clock text-amber-600 mt-1"></i>
                    <p class="text-amber-900 font-semibold">
                      Please avoid submitting requests during weekends,
                      public holidays or outside banking hours, as processing
                      may be delayed or impossible.
                    </p>
                  </div>
                </div>

                <p>
                  Kindly plan ahead and submit all requests within normal
                  banking hours to ensure timely processing.
                </p>

                <p class="font-semibold text-slate-800">
                  Thank you for your cooperation.
                </p>
              </div>
            </div>

            <!-- Acknowledgement -->
            <div class="px-6 sm:px-8 pb-7">
              <div class="border-t border-gray-100 pt-5">
                <button
                  type="button"
                  class="notice-ack-btn w-full flex items-center justify-center gap-2 rounded-xl px-5 py-4 text-white font-extrabold text-sm sm:text-base transition-all duration-200"
                  @click="acknowledgeNotice"
                >
                  <i class="fa-solid fa-circle-check"></i>
                  I Understand
                </button>

                <p class="text-center text-[11px] text-gray-400 mt-3">
                  You must acknowledge this notice to access the agent portal.
                </p>
              </div>
            </div>
          </section>
        </div>
      </Transition>
    </Teleport>

  </div>
</template>

<style scoped>
.notice-panel {
  animation: notice-enter 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

.notice-ack-btn {
  background: linear-gradient(135deg, #9e171d, #d52b32);
  box-shadow: 0 6px 18px rgba(158, 23, 29, 0.2);
}

.notice-ack-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 9px 22px rgba(158, 23, 29, 0.3);
}

.notice-ack-btn:active {
  transform: translateY(0);
}

.notice-ack-btn:focus-visible {
  outline: 3px solid rgba(213, 43, 50, 0.3);
  outline-offset: 3px;
}

.notice-modal-enter-active,
.notice-modal-leave-active {
  transition: opacity 0.25s ease;
}

.notice-modal-enter-from,
.notice-modal-leave-to {
  opacity: 0;
}

@keyframes notice-enter {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .notice-panel {
    animation: none;
  }

  .notice-modal-enter-active,
  .notice-modal-leave-active {
    transition: none;
  }
}
</style>
