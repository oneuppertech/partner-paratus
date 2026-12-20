<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import AOS from 'aos'
import { ElMessage, ElNotification } from 'element-plus'
import { supabase } from '@/services/supabase.js'
import { useAgentAuthStore } from '@/stores/agentAuth'
import { useAgentReports } from '@/composables/useAgentReports'
import { formatCurrency, formatNairaShort, formatDate, filterLoansByStatus, STATUS_FILTERS } from '@/utils/agentHelpers'
import StatCard from '@/components/agent/StatCard.vue'
import AgentSkeleton from '@/components/agent/AgentSkeleton.vue'

const store = useAgentAuthStore()
const { exportLoansExcel, exportLoansPDF } = useAgentReports()

const stats = ref(null)
const loading = ref(true)
const barsReady = ref(false)

const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
})

const maxMonth = computed(() => Math.max(...(stats.value?.monthly || []).map((m) => Number(m.amount)), 1))

const load = async () => {
  loading.value = true
  const { data, error } = await supabase.rpc('agent_dashboard_stats')
  if (error) {
    ElNotification({ title: 'Error', message: 'Could not load your dashboard', type: 'error' })
  } else {
    stats.value = data
  }
  loading.value = false
  await nextTick()
  AOS.refreshHard()
  // let bars mount at 0 height, then grow
  requestAnimationFrame(() => requestAnimationFrame(() => (barsReady.value = true)))
}

// Reports
const reportStatus = ref('All')
const reportBusy = ref('')

const runReport = async (kind) => {
  reportBusy.value = kind
  try {
    const { data, error } = await supabase.rpc('agent_get_loans')
    if (error) throw error
    const loans = filterLoansByStatus(data || [], reportStatus.value)
    if (!loans.length) {
      ElMessage({ message: 'No loans match this status', type: 'warning' })
      return
    }
    if (kind === 'excel') exportLoansExcel(loans, store.agent?.full_name)
    else await exportLoansPDF(loans, store.agent, reportStatus.value)
  } catch (err) {
    ElNotification({ title: 'Error', message: err.message || 'Report failed', type: 'error' })
  } finally {
    reportBusy.value = ''
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-8">
    <!-- Welcome -->
    <section class="ag-grad rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden" data-aos="fade-up">
      <div class="absolute -right-10 -top-10 h-44 w-44 rounded-[1.5rem] bg-white/10" style="--r: 15deg; animation: ag-float 9s ease-in-out infinite"></div>
      <span class="block h-1.5 w-10 bg-white mb-4"></span>
      <p class="text-red-100 text-sm">{{ greeting }}</p>
      <h1 class="ag-display text-xl lg:text-2xl mt-1">{{ store.agent?.full_name }}</h1>
      <div class="flex flex-wrap gap-2 mt-5 text-xs font-semibold">
        <span v-if="store.agent?.location" class="bg-white/15 rounded-full px-3 py-1.5">
          <i class="fa-solid fa-location-dot mr-1.5"></i>{{ store.agent.location }}
        </span>
        <span v-if="store.agent?.agreed_rate != null" class="bg-white/15 rounded-full px-3 py-1.5">
          <i class="fa-solid fa-percent mr-1.5"></i>Agreed rate {{ Number(store.agent.agreed_rate).toFixed(2) }}%
        </span>
        <span class="bg-white/15 rounded-full px-3 py-1.5 capitalize">
          <i class="fa-solid fa-circle-check mr-1.5"></i>{{ store.agent?.status }}
        </span>
      </div>
    </section>

    <!-- Stats -->
    <section>
      <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AgentSkeleton v-for="n in 8" :key="n" variant="stat" />
      </div>

      <div v-else-if="stats" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div data-aos="fade-up" data-aos-delay="0">
          <StatCard tone="brand" label="Total disbursed" icon="fa-solid fa-naira-sign" :value="Number(stats.total_disbursed)" :format="formatNairaShort" :hint="formatCurrency(stats.total_disbursed)" />
        </div>
        <div data-aos="fade-up" data-aos-delay="60">
          <StatCard label="Customers" icon="fa-solid fa-users" :value="stats.customers" />
        </div>
        <div data-aos="fade-up" data-aos-delay="120">
          <StatCard label="Total loans" icon="fa-solid fa-file-invoice-dollar" :value="stats.total_loans" />
        </div>
        <div data-aos="fade-up" data-aos-delay="180">
          <StatCard label="Active loans" icon="fa-solid fa-circle-play" :value="stats.active" />
        </div>
        <div data-aos="fade-up" data-aos-delay="0">
          <StatCard label="Active, under 5 days left" icon="fa-solid fa-hourglass-half" :value="stats.expiring" />
        </div>
        <div data-aos="fade-up" data-aos-delay="60">
          <StatCard label="Closed" icon="fa-solid fa-circle-xmark" :value="stats.closed" />
        </div>
        
      </div>
    </section>

    <!-- Chart + expiring -->
    <section class="grid lg:grid-cols-5 gap-6">
      <div class="lg:col-span-3">
        <AgentSkeleton v-if="loading" variant="chart" />
        <div v-else class="ag-card p-6 h-full" data-aos="fade-up">
          <span class="ag-bar"></span>
          <h2 class="font-extrabold">Disbursed in the last 6 months</h2>
          <div class="flex items-end gap-3 sm:gap-5 h-52 mt-6">
            <div v-for="(m, i) in stats?.monthly || []" :key="m.month" class="flex-1 h-full flex flex-col justify-end items-center gap-2 group">
              <span class="text-[11px] font-bold text-[var(--ag-red-dark)] opacity-0 group-hover:opacity-100 transition">
                {{ formatNairaShort(m.amount) }}
              </span>
              <div
                class="w-full rounded-t-lg ag-grad transition-all duration-[900ms] ease-out min-h-[4px]"
                :style="{
                  height: barsReady ? `${Math.max((Number(m.amount) / maxMonth) * 100, 2)}%` : '0%',
                  transitionDelay: `${i * 80}ms`
                }"
              ></div>
              <span class="text-xs text-[var(--ag-muted)] font-semibold">{{ m.month }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="lg:col-span-2">
        <div class="ag-card p-6 h-full" data-aos="fade-up" data-aos-delay="80">
          <span class="ag-bar"></span>
          <h2 class="font-extrabold">Expiring in the next 5 days</h2>
          <AgentSkeleton v-if="loading" variant="list" :rows="4" class="mt-5" />
          <p v-else-if="!stats?.expiring_soon?.length" class="text-sm text-[var(--ag-muted)] mt-4">
            Nothing is about to expire. You're all caught up.
          </p>
          <ul v-else class="mt-4 divide-y divide-[var(--ag-line)]">
            <li v-for="l in stats.expiring_soon" :key="l.id" class="py-3 flex items-center gap-3">
              <span class="h-10 w-10 rounded-xl bg-[var(--ag-red-soft)] text-[var(--ag-red)] font-extrabold text-sm flex items-center justify-center">
                {{ l.days_left }}d
              </span>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold truncate">{{ l.customer_name }}</p>
                <p class="text-xs text-[var(--ag-muted)]">Expires {{ formatDate(l.expiry_date) }}</p>
              </div>
              <span class="text-sm font-semibold">{{ formatNairaShort(l.loan_amount) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Reports -->
    <section class="ag-card p-6" data-aos="fade-up">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[220px]">
          <span class="ag-bar"></span>
          <h2 class="font-extrabold">Loan report</h2>
          <p class="text-sm text-[var(--ag-muted)] mt-1">Download every loan assigned to you, filtered by status.</p>
        </div>
        <el-select
  v-model="reportStatus"
  placeholder="Filter by status"
  class="!w-48 dashboard-report-select"
  aria-label="Loan report status"
>
  <el-option
    v-for="s in STATUS_FILTERS"
    :key="s"
    :label="s"
    :value="s"
  />
</el-select>
        <button class="ag-btn-ghost" :disabled="!!reportBusy" @click="runReport('excel')">
          <i :class="reportBusy === 'excel' ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-file-excel'"></i> Excel
        </button>
        <button class="ag-btn" :disabled="!!reportBusy" @click="runReport('pdf')">
          <i :class="reportBusy === 'pdf' ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-file-pdf'"></i> PDF
        </button>
      </div>
    </section>
  </div>
</template>

<style>
.dashboard-report-select .el-select__wrapper {
  min-height: 42px;
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--ag-line) inset;
}

.dashboard-report-select .el-select__wrapper:hover {
  box-shadow: 0 0 0 1px var(--ag-red) inset;
}

.dashboard-report-select .el-select__wrapper.is-focused {
  box-shadow: 0 0 0 1px var(--ag-red) inset;
}

.dashboard-report-select .el-select-dropdown__item.is-selected {
  color: var(--ag-red);
  font-weight: 700;
}
</style>