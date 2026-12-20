<script setup>
import { ref, watch, computed, onMounted, onBeforeUnmount } from 'vue'
import { supabase } from '@/services/supabase.js'
import AgentSkeleton from '@/components/agent/AgentSkeleton.vue'
import { formatCurrency, formatDate, getStatusBadge, badgeClass, initials } from '@/utils/agentHelpers'

const props = defineProps({ customerId: { type: String, default: null } })
const emit = defineEmits(['close'])

const loading = ref(false)
const error = ref('')
const detail = ref(null)

const load = async (id) => {
  if (!id) return
  loading.value = true
  error.value = ''
  detail.value = null
  const { data, error: err } = await supabase.rpc('agent_get_customer_detail', { p_customer_id: id })
  if (err) error.value = 'Could not load this customer'
  else detail.value = data
  loading.value = false
}

watch(() => props.customerId, load)

const repaidFor = (loanId) =>
  (detail.value?.repayments || []).filter((r) => r.loan_id === loanId).reduce((s, r) => s + Number(r.amount || 0), 0)

const totalRepaid = computed(() => (detail.value?.repayments || []).reduce((s, r) => s + Number(r.amount || 0), 0))

const onKey = (e) => e.key === 'Escape' && props.customerId && emit('close')
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div>
    <transition name="ag-fade">
      <div v-if="customerId" class="fixed inset-0 z-[55] bg-black/40" @click="emit('close')"></div>
    </transition>

    <transition name="ag-slide">
      <aside
        v-if="customerId"
        class="fixed top-0 right-0 z-[56] h-full w-full sm:w-[460px] bg-white shadow-2xl overflow-y-auto"
        role="dialog"
        aria-label="Customer details"
      >
        <div class="ag-grad text-white p-6 flex items-start gap-4">
          <div class="h-12 w-12 rounded-full bg-white/15 flex items-center justify-center font-extrabold">
            {{ initials(detail?.customer?.full_name) }}
          </div>
          <div class="flex-1 min-w-0">
            <div v-if="loading" class="space-y-2">
              <div class="h-4 w-40 rounded bg-white/25"></div>
              <div class="h-3 w-28 rounded bg-white/20"></div>
            </div>
            <template v-else>
              <h2 class="text-lg font-extrabold truncate">{{ detail?.customer?.full_name }}</h2>
              <p class="text-sm text-red-100">{{ detail?.customer?.account_number || 'No account number' }}</p>
            </template>
          </div>
          <button class="h-9 w-9 rounded-full hover:bg-white/15 transition" aria-label="Close" @click="emit('close')">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="p-6 space-y-6">
          <AgentSkeleton v-if="loading" variant="list" :rows="4" />
          <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>

          <template v-else-if="detail">
            <section class="ag-pop grid grid-cols-2 gap-3 text-sm">
              <div class="rounded-xl bg-[var(--ag-bg)] p-3">
                <p class="text-xs text-[var(--ag-muted)]">Phone</p>
                <p class="font-semibold mt-0.5">{{ detail.customer.phone || 'N/A' }}</p>
              </div>
              <div class="rounded-xl bg-[var(--ag-bg)] p-3">
                <p class="text-xs text-[var(--ag-muted)]">Email</p>
                <p class="font-semibold mt-0.5 truncate">{{ detail.customer.email || 'N/A' }}</p>
              </div>
              <div class="rounded-xl bg-[var(--ag-bg)] p-3">
                <p class="text-xs text-[var(--ag-muted)]">Loans</p>
                <p class="font-semibold mt-0.5">{{ detail.loans.filter((l) => l.loan_type !== 'extension').length }}</p>
              </div>
              <div class="rounded-xl bg-[var(--ag-bg)] p-3">
                <p class="text-xs text-[var(--ag-muted)]">Total repaid</p>
                <p class="font-semibold mt-0.5">{{ formatCurrency(totalRepaid) }}</p>
              </div>
            </section>

            <section>
              <span class="ag-bar"></span>
              <h3 class="font-extrabold">Loans</h3>
              <div class="mt-3 space-y-3">
                <div
                  v-for="(l, i) in detail.loans"
                  :key="l.id"
                  class="ag-pop border border-[var(--ag-line)] rounded-xl p-4"
                  :style="{ animationDelay: `${i * 60}ms` }"
                >
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-extrabold">{{ formatCurrency(l.loan_amount) }}</p>
                    <span
                      class="px-2 py-0.5 rounded-full text-xs font-semibold"
                      :class="badgeClass[getStatusBadge(l).color]"
                    >
                      {{ getStatusBadge(l).text }}
                    </span>
                  </div>
                  <p v-if="l.loan_type === 'extension'" class="text-xs font-semibold text-[var(--ag-red-dark)] mt-1">Extension</p>
                  <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[var(--ag-muted)] mt-3">
                    <span>Disbursed: <b class="text-[var(--ag-ink)]">{{ formatDate(l.disbursed_at) }}</b></span>
                    <span>Expiry: <b class="text-[var(--ag-ink)]">{{ formatDate(l.expiry_date) }}</b></span>
                    <span>Tenure: <b class="text-[var(--ag-ink)]">{{ l.tenure_days }} days</b></span>
                    <span>Repaid: <b class="text-[var(--ag-ink)]">{{ formatCurrency(repaidFor(l.id)) }}</b></span>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <span class="ag-bar"></span>
              <h3 class="font-extrabold">Repayments</h3>
              <p v-if="!detail.repayments.length" class="text-sm text-[var(--ag-muted)] mt-2">No repayments recorded yet.</p>
              <ul v-else class="mt-3 divide-y divide-[var(--ag-line)]">
                <li v-for="r in detail.repayments" :key="r.id" class="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p class="font-semibold">{{ formatCurrency(r.amount) }}</p>
                    <p class="text-xs text-[var(--ag-muted)]">{{ r.method || 'Payment' }}</p>
                  </div>
                  <span class="text-xs text-[var(--ag-muted)]">{{ formatDate(r.payment_date) }}</span>
                </li>
              </ul>
            </section>
          </template>
        </div>
      </aside>
    </transition>
  </div>
</template>
