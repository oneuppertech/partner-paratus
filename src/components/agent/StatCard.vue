<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'

const props = defineProps({
  label: { type: String, required: true },
  value: { type: Number, default: 0 },
  icon: { type: String, default: 'fa-solid fa-chart-simple' },
  tone: { type: String, default: 'light' }, // 'light' | 'brand'
  format: { type: Function, default: (v) => Math.round(v).toLocaleString() },
  hint: { type: String, default: '' }
})

const shown = ref(0)
let raf = null

const run = (to) => {
  cancelAnimationFrame(raf)
  const from = shown.value
  const start = performance.now()
  const duration = 900
  const step = (now) => {
    const p = Math.min((now - start) / duration, 1)
    const eased = 1 - Math.pow(1 - p, 3)
    shown.value = from + (to - from) * eased
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

watch(() => props.value, run, { immediate: true })
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <div
    class="p-5 rounded-[14px] ag-lift"
    :class="tone === 'brand' ? 'ag-grad text-white shadow-lg shadow-red-900/20' : 'ag-card'"
  >
    <div class="flex items-start justify-between gap-3">
      <p class="text-sm font-semibold" :class="tone === 'brand' ? 'text-red-100' : 'text-[var(--ag-muted)]'">
        {{ label }}
      </p>
      <span
        class="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-base"
        :class="tone === 'brand' ? 'bg-white/15 text-white' : 'bg-[var(--ag-red-soft)] text-[var(--ag-red)]'"
      >
        <i :class="icon"></i>
      </span>
    </div>
    <p class="mt-4 text-2xl lg:text-[1.65rem] font-extrabold tabular-nums leading-none">
      {{ format(shown) }}
    </p>
    <p v-if="hint" class="mt-2 text-xs" :class="tone === 'brand' ? 'text-red-100' : 'text-[var(--ag-muted)]'">
      {{ hint }}
    </p>
  </div>
</template>
