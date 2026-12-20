<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { supabase } from '@/services/supabase.js'
import { useAgentAuthStore } from '@/stores/agentAuth'
import { formatCurrency } from '@/utils/agentHelpers'

const store = useAgentAuthStore()

const open = ref(false)
const step = ref('menu') // 'menu' | 'payment' | 'enquiry'

const loans = ref([])
const loadingLoans = ref(false)
let loansLoaded = false

const pay = ref({ loanId: null, amount: '', note: '' })
const enquiry = ref({ topic: '', message: '' })
const topics = ['Customer issue', 'Loan extension', 'Report request', 'Login help', 'Something else']

// Payments are made against a main loan, so extensions are left out
const payableLoans = computed(() =>
  loans.value
    .filter((l) => l.loan_type !== 'extension' && l.status === 'active')
    .map((l) => ({ ...l, label: `${l.customer_name} - ${formatCurrency(l.loan_amount)}` }))
)

const loadLoans = async () => {
  if (loansLoaded) return
  loadingLoans.value = true
  const { data } = await supabase.rpc('agent_get_loans')
  loans.value = data || []
  loansLoaded = true
  loadingLoans.value = false
}

watch(step, (s) => {
  if (s === 'payment') loadLoans()
})

watch(open, (isOpen) => {
  if (!isOpen) setTimeout(() => (step.value = 'menu'), 250)
})

const openWhatsApp = (number, text) => {
  const n = String(number || '').replace(/\D/g, '')
  if (!n) {
    ElMessage({ message: 'This chat line is not set up yet. Please contact your administrator.', type: 'warning' })
    return
  }
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}

const agentLine = () => `${store.agent?.full_name || 'Agent'}${store.agent?.alias ? ` (${store.agent.alias})` : ''}`

const sendPayment = () => {
  const loan = payableLoans.value.find((l) => l.id === pay.value.loanId)
  const lines = [
    'Hello Paratus Admin,',
    `I'm ${agentLine()} and I'd like to make a payment.`,
    loan ? `Customer: ${loan.customer_name}` : null,
    loan ? `Account number: ${loan.customer_account_number || 'N/A'}` : null,
    loan ? `Loan amount: ${formatCurrency(loan.loan_amount)}` : null,
    pay.value.amount ? `Payment amount: ${formatCurrency(Number(pay.value.amount))}` : null,
    pay.value.note ? `Note: ${pay.value.note}` : null
  ].filter(Boolean)
  openWhatsApp(store.contacts?.payments_whatsapp, lines.join('\n'))
}

const sendEnquiry = () => {
  const lines = [
    'Hello Paratus Support,',
    `I'm ${agentLine()}.`,
    enquiry.value.topic ? `Topic: ${enquiry.value.topic}` : null,
    enquiry.value.message || null
  ].filter(Boolean)
  openWhatsApp(store.contacts?.support_whatsapp, lines.join('\n'))
}
</script>

<template>
  <div class="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
    <!-- Panel -->
    <transition name="ag-rise">
      <div
        v-if="open"
        class="w-[calc(100vw-2.5rem)] sm:w-[360px] max-h-[75vh] flex flex-col rounded-2xl overflow-hidden bg-white border border-[var(--ag-line)] shadow-2xl shadow-red-900/20"
        role="dialog"
        aria-label="Paratus support chat"
      >
        <div class="ag-grad text-white px-5 py-4 flex items-center gap-3">
          <button
            v-if="step !== 'menu'"
            class="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 transition flex items-center justify-center"
            aria-label="Back"
            @click="step = 'menu'"
          >
            <i class="fa-solid fa-chevron-left text-xs"></i>
          </button>
          <div class="h-10 w-10 rounded-full bg-white/15 flex items-center justify-center">
            <i class="fa-brands fa-whatsapp text-lg"></i>
          </div>
          <div class="flex-1 min-w-0">
            <p class="font-bold leading-tight">Paratus support</p>
            <p class="text-xs text-red-100 flex items-center gap-1.5">
              <span class="h-2 w-2 rounded-full bg-emerald-300"></span> Continues on WhatsApp
            </p>
          </div>
          <button class="h-8 w-8 rounded-full hover:bg-white/15 transition" aria-label="Close chat" @click="open = false">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 bg-[var(--ag-bg)] space-y-4">
          <!-- Menu -->
          <template v-if="step === 'menu'">
            <div class="ag-pop bg-white border border-[var(--ag-line)] rounded-2xl rounded-tl-sm px-4 py-3 text-sm max-w-[88%]">
              Hi {{ store.agent?.full_name?.split(' ')[0] || 'there' }}, how can we help today?
            </div>
            <button
              class="ag-pop ag-lift w-full text-left bg-white border border-[var(--ag-line)] rounded-xl p-4 flex items-center gap-3"
              style="animation-delay: 0.1s"
              @click="step = 'payment'"
            >
              <span class="h-10 w-10 rounded-xl bg-[var(--ag-red-soft)] text-[var(--ag-red)] flex items-center justify-center">
                <i class="fa-solid fa-money-bill-transfer"></i>
              </span>
              <span class="flex-1">
                <span class="block font-bold text-sm">Make a payment</span>
                <span class="block text-xs text-[var(--ag-muted)]">Chat with the admin on WhatsApp</span>
              </span>
              <i class="fa-solid fa-chevron-right text-xs text-[var(--ag-muted)]"></i>
            </button>
            <button
              class="ag-pop ag-lift w-full text-left bg-white border border-[var(--ag-line)] rounded-xl p-4 flex items-center gap-3"
              style="animation-delay: 0.2s"
              @click="step = 'enquiry'"
            >
              <span class="h-10 w-10 rounded-xl bg-[var(--ag-red-soft)] text-[var(--ag-red)] flex items-center justify-center">
                <i class="fa-regular fa-comments"></i>
              </span>
              <span class="flex-1">
                <span class="block font-bold text-sm">General enquiries</span>
                <span class="block text-xs text-[var(--ag-muted)]">Chat with our staff on WhatsApp</span>
              </span>
              <i class="fa-solid fa-chevron-right text-xs text-[var(--ag-muted)]"></i>
            </button>
          </template>

          <!-- Payment -->
          <template v-else-if="step === 'payment'">
            <div class="ag-pop bg-white border border-[var(--ag-line)] rounded-2xl rounded-tl-sm px-4 py-3 text-sm max-w-[92%]">
              Pick the loan you're paying for. We'll prepare the message for the admin.
            </div>
            <div class="space-y-3">
              <div v-if="loadingLoans" class="ag-shimmer h-11 w-full"></div>
             <el-select
  v-else
  v-model="pay.loanId"
  placeholder="Select a customer loan (optional)"
  clearable
  filterable
  class="w-full agent-chat-select"
  popper-class="agent-chat-select-popper"
>
  <el-option
    v-for="l in payableLoans"
    :key="l.id"
    :label="l.label"
    :value="l.id"
  />
</el-select>
              <input v-model="pay.amount" type="number" min="0" class="ag-input" placeholder="Payment amount (₦)" />
              <textarea v-model="pay.note" rows="2" class="ag-input resize-none" placeholder="Add a note (optional)"></textarea>
              <button class="ag-btn w-full" @click="sendPayment">
                <i class="fa-brands fa-whatsapp"></i> Continue on WhatsApp
              </button>
            </div>
          </template>

          <!-- Enquiry -->
          <template v-else>
            <div class="ag-pop bg-white border border-[var(--ag-line)] rounded-2xl rounded-tl-sm px-4 py-3 text-sm max-w-[92%]">
              What's your enquiry about?
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="t in topics"
                :key="t"
                class="px-3 py-1.5 rounded-full text-xs font-semibold border transition"
                :class="
                  enquiry.topic === t
                    ? 'bg-[var(--ag-red)] text-white border-[var(--ag-red)]'
                    : 'bg-white text-[var(--ag-red-dark)] border-[#f3caca] hover:bg-[var(--ag-red-soft)]'
                "
                @click="enquiry.topic = t"
              >
                {{ t }}
              </button>
            </div>
            <textarea v-model="enquiry.message" rows="4" class="ag-input resize-none" placeholder="Type your message"></textarea>
            <button class="ag-btn w-full" @click="sendEnquiry">
              <i class="fa-brands fa-whatsapp"></i> Continue on WhatsApp
            </button>
          </template>
        </div>
      </div>
    </transition>

    <!-- Launcher -->
    <button
      class="h-14 w-14 rounded-full ag-grad text-white text-xl shadow-xl shadow-red-900/30 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
      :class="{ 'ag-ring': !open }"
      :aria-label="open ? 'Close support chat' : 'Open support chat'"
      @click="open = !open"
    >
      <i :class="open ? 'fa-solid fa-xmark' : 'fa-solid fa-headset'"></i>
    </button>
  </div>
</template>

<style>
.agent-chat-select {
  width: 100%;
}

.agent-chat-select .el-select__wrapper {
  min-height: 44px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 0 0 1px var(--ag-line) inset;
  transition: box-shadow 0.2s ease;
}

.agent-chat-select .el-select__wrapper:hover {
  box-shadow: 0 0 0 1px var(--ag-red) inset;
}

.agent-chat-select .el-select__wrapper.is-focused {
  box-shadow: 0 0 0 1px var(--ag-red) inset;
}

.agent-chat-select .el-select__placeholder {
  color: #9ca3af;
  font-size: 13px;
}

.agent-chat-select-popper {
  border-radius: 10px !important;
}

.agent-chat-select-popper .el-select-dropdown__item.is-selected {
  color: var(--ag-red);
  font-weight: 700;
}

.agent-chat-select-popper .el-select-dropdown__item:hover {
  background: var(--ag-red-soft);
}
</style>