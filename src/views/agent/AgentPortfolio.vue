<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import AOS from 'aos'
import { ElNotification } from 'element-plus'
import { supabase } from '@/services/supabase.js'
import {
  formatCurrency,
  formatDate,
  getStatusBadge,
  badgeClass,
  filterLoansByStatus,
  STATUS_FILTERS,
  initials
} from '@/utils/agentHelpers'
import AgentSkeleton from '@/components/agent/AgentSkeleton.vue'
import AgentCustomerDrawer from '@/components/agent/AgentCustomerDrawer.vue'

const tab = ref('loans') // 'loans' | 'customers'
const loading = ref(true)
const loans = ref([])
const customers = ref([])
const search = ref('')
const statusFilter = ref('All')
const expanded = ref(new Set())
const drawerCustomerId = ref(null)

const toggleRow = (id) => {
  expanded.value.has(id) ? expanded.value.delete(id) : expanded.value.add(id)
  expanded.value = new Set(expanded.value)
}

// Same shape as the admin page: main loans with their extensions nested underneath
const mainLoans = computed(() => loans.value.filter((l) => l.loan_type !== 'extension'))
const extensionsByParent = computed(() => {
  const map = {}
  loans.value
    .filter((l) => l.loan_type === 'extension' && l.parent_loan_id)
    .forEach((e) => (map[e.parent_loan_id] ||= []).push(e))
  return map
})

const q = computed(() => search.value.trim().toLowerCase())

const filteredLoans = computed(() => {
  let list = filterLoansByStatus(mainLoans.value, statusFilter.value)
  if (q.value) {
    list = list.filter((l) =>
      [l.customer_name, l.customer_account_number, l.customer_phone, l.facility_name].some((v) =>
        String(v || '').toLowerCase().includes(q.value)
      )
    )
  }
  return list
})

const filteredCustomers = computed(() => {
  if (!q.value) return customers.value
  return customers.value.filter((c) =>
    [c.full_name, c.account_number, c.phone, c.email].some((v) => String(v || '').toLowerCase().includes(q.value))
  )
})

const load = async () => {
  loading.value = true
  const [l, c] = await Promise.all([supabase.rpc('agent_get_loans'), supabase.rpc('agent_get_customers')])
  if (l.error || c.error) {
    ElNotification({ title: 'Error', message: 'Could not load your portfolio', type: 'error' })
  }
  loans.value = l.data || []
  customers.value = c.data || []
  loading.value = false
  await nextTick()
  AOS.refreshHard()
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-end gap-4" data-aos="fade-up">
      <div class="flex-1 min-w-[220px]">
        <span class="ag-bar"></span>
        <h1 class="ag-display text-lg lg:text-xl">Customers and loans</h1>
        <p class="text-sm text-[var(--ag-muted)] mt-1.5">Everything linked to you. This view is read-only.</p>
      </div>

      <div class="relative w-full sm:w-72">
        <i class="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ag-muted)] text-sm"></i>
        <input v-model="search" class="ag-input !pl-10" placeholder="Search name, account or phone" aria-label="Search" />
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="60">
      <div class="inline-flex p-1 rounded-xl bg-white border border-[var(--ag-line)]">
        <button
          v-for="t in [{ k: 'loans', label: 'Loans', n: mainLoans.length }, { k: 'customers', label: 'Customers', n: customers.length }]"
          :key="t.k"
          class="px-4 py-2 rounded-lg text-sm font-bold transition-all"
          :class="tab === t.k ? 'ag-grad text-white shadow-md shadow-red-900/20' : 'text-[var(--ag-muted)] hover:text-[var(--ag-red-dark)]'"
          @click="tab = t.k"
        >
          {{ t.label }}
          <span class="ml-1 text-xs opacity-80">{{ loading ? '' : t.n }}</span>
        </button>
      </div>

      <div v-if="tab === 'loans'" class="flex flex-wrap gap-2">
        <button
          v-for="s in STATUS_FILTERS"
          :key="s"
          class="px-3 py-1.5 rounded-full text-xs font-semibold border transition"
          :class="
            statusFilter === s
              ? 'bg-[var(--ag-red)] text-white border-[var(--ag-red)]'
              : 'bg-white text-[var(--ag-red-dark)] border-[#f3caca] hover:bg-[var(--ag-red-soft)]'
          "
          @click="statusFilter = s"
        >
          {{ s }}
        </button>
      </div>
    </div>

    <AgentSkeleton v-if="loading" variant="table" :rows="7" :cols="tab === 'loans' ? 8 : 6" />

    <template v-else>
      <!-- Loans -->
      <div v-if="tab === 'loans'" class="ag-card overflow-hidden" data-aos="fade-up">
        <div v-if="!filteredLoans.length" class="p-12 text-center">
          <i class="fa-regular fa-folder-open text-3xl text-[#e8b9b9]"></i>
          <p class="font-bold mt-3">No loans found</p>
          <p class="text-sm text-[var(--ag-muted)]">Try a different status or search term.</p>
        </div>

        <div v-else class="overflow-x-auto max-h-[620px]">
          <table class="ag-table min-w-full">
            <thead class="sticky top-0 z-10">
              <tr>
                <th class="w-10"></th>
                <th>Customer</th>
                <th>Account no.</th>
                <th>Bank</th>
                <th>Loan amount</th>
                <th>Repaid</th>
                <th>Rate</th>
                <th>Disbursed</th>
                <th>Duration</th>
                <th>Expiry</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="l in filteredLoans" :key="l.id">
                <tr :class="{ 'bg-[#fffafa]': expanded.has(l.id) }">
                  <td class="!px-3">
                    <button
                      v-if="extensionsByParent[l.id]?.length"
                      class="relative h-7 w-7 rounded-lg border border-[#f3caca] text-[var(--ag-red)] hover:bg-[var(--ag-red-soft)] transition"
                      :aria-label="expanded.has(l.id) ? 'Hide extensions' : 'Show extensions'"
                      @click="toggleRow(l.id)"
                    >
                      <i class="fa-solid fa-chevron-right text-[10px] transition-transform" :class="{ 'rotate-90': expanded.has(l.id) }"></i>
                      <span class="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-[var(--ag-red)] text-white text-[9px] font-bold flex items-center justify-center">
                        {{ extensionsByParent[l.id].length }}
                      </span>
                    </button>
                  </td>
                  <td class="font-semibold">{{ l.customer_name }}</td>
                  <td>{{ l.customer_account_number || 'N/A' }}</td>
                  <td>{{ l.facility_name || 'N/A' }}</td>
                  <td class="font-semibold">{{ formatCurrency(l.loan_amount) }}</td>
                  <td>{{ formatCurrency(l.amount_repaid) }}</td>
                  <td>{{ l.agreed_rate != null ? Number(l.agreed_rate).toFixed(1) : '0.0' }}%</td>
                  <td>{{ formatDate(l.disbursed_at) }}</td>
                  <td>{{ l.tenure_days }} days</td>
                  <td>{{ formatDate(l.expiry_date) }}</td>
                  <td>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold" :class="badgeClass[getStatusBadge(l).color]">
                      {{ getStatusBadge(l).text }}
                    </span>
                  </td>
                </tr>

                <tr v-if="expanded.has(l.id)">
                  <td colspan="11" class="!p-0 bg-[#fff6f6]">
                    <div class="ag-pop px-6 py-4 pl-14">
                      <p class="text-xs font-bold text-[var(--ag-red-dark)] mb-2">
                        <i class="fa-solid fa-code-branch mr-1.5"></i>Extensions for {{ l.customer_name }}
                      </p>
                      <table class="w-full text-left">
                        <thead>
                          <tr class="text-xs text-[var(--ag-muted)]">
                            <th class="!bg-transparent !text-[var(--ag-muted)] !px-2 !py-1.5">#</th>
                            <th class="!bg-transparent !text-[var(--ag-muted)] !px-2 !py-1.5">Disbursed</th>
                            <th class="!bg-transparent !text-[var(--ag-muted)] !px-2 !py-1.5">Tenure</th>
                            <th class="!bg-transparent !text-[var(--ag-muted)] !px-2 !py-1.5">Expiry</th>
                            <th class="!bg-transparent !text-[var(--ag-muted)] !px-2 !py-1.5">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr v-for="(e, i) in extensionsByParent[l.id]" :key="e.id">
                            <td class="!px-2 !py-2">{{ i + 1 }}</td>
                            <td class="!px-2 !py-2">{{ formatDate(e.disbursed_at) }}</td>
                            <td class="!px-2 !py-2">{{ e.tenure_days }} days</td>
                            <td class="!px-2 !py-2">{{ formatDate(e.expiry_date) }}</td>
                            <td class="!px-2 !py-2">
                              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold" :class="badgeClass[getStatusBadge(e).color]">
                                {{ getStatusBadge(e).text }}
                              </span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Customers -->
      <div v-else class="ag-card overflow-hidden" data-aos="fade-up">
        <div v-if="!filteredCustomers.length" class="p-12 text-center">
          <i class="fa-regular fa-address-book text-3xl text-[#e8b9b9]"></i>
          <p class="font-bold mt-3">No customers found</p>
          <p class="text-sm text-[var(--ag-muted)]">Customers appear here once a loan is assigned to you.</p>
        </div>

        <div v-else class="overflow-x-auto max-h-[620px]">
          <table class="ag-table min-w-full">
            <thead class="sticky top-0 z-10">
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Account no.</th>
                <th>Bank</th>
                <th>Loans</th>
                <th>Active</th>
                <th>Total borrowed</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="c in filteredCustomers"
                :key="c.id"
                class="cursor-pointer"
                tabindex="0"
                @click="drawerCustomerId = c.id"
                @keyup.enter="drawerCustomerId = c.id"
              >
                <td>
                  <div class="flex items-center gap-3">
                    <span class="h-8 w-8 rounded-full bg-[var(--ag-red-soft)] text-[var(--ag-red)] text-xs font-extrabold flex items-center justify-center">
                      {{ initials(c.full_name) }}
                    </span>
                    <span class="font-semibold">{{ c.full_name }}</span>
                  </div>
                </td>
                <td>{{ c.phone || 'N/A' }}</td>
                <td>{{ c.account_number || 'N/A' }}</td>
                <td>{{ c.bank_name || 'N/A' }}</td>
                <td>{{ c.loans_count }}</td>
                <td>{{ c.active_loans }}</td>
                <td class="font-semibold">{{ formatCurrency(c.total_borrowed) }}</td>
                <td>
                  <span
                    class="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
                    :class="c.status === 'active' ? badgeClass.green : c.status === 'blacklisted' ? badgeClass.red : badgeClass.gray"
                  >
                    {{ c.status || 'active' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <AgentCustomerDrawer :customer-id="drawerCustomerId" @close="drawerCustomerId = null" />
  </div>
</template>
