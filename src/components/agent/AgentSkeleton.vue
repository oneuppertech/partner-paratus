<script setup>
defineProps({
  variant: { type: String, default: 'text' }, // 'stat' | 'table' | 'chart' | 'list' | 'text'
  rows: { type: Number, default: 5 },
  cols: { type: Number, default: 6 }
})
</script>

<template>
  <!-- Stat card -->
  <div v-if="variant === 'stat'" class="ag-card p-5">
    <div class="flex items-center justify-between">
      <div class="ag-shimmer h-3 w-24"></div>
      <div class="ag-shimmer h-10 w-10 !rounded-xl"></div>
    </div>
    <div class="ag-shimmer h-8 w-32 mt-5"></div>
    <div class="ag-shimmer h-3 w-20 mt-3"></div>
  </div>

  <!-- Table -->
  <div v-else-if="variant === 'table'" class="ag-card overflow-hidden">
    <div class="p-4 border-b border-[var(--ag-line)] flex gap-3">
      <div class="ag-shimmer h-9 w-40"></div>
      <div class="ag-shimmer h-9 w-56 ml-auto"></div>
    </div>
    <div
      v-for="r in rows"
      :key="r"
      class="grid gap-4 px-4 py-4 border-t border-[var(--ag-line)]"
      :style="{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }"
    >
      <div v-for="c in cols" :key="c" class="ag-shimmer h-4" :style="{ width: `${55 + ((r * c * 7) % 40)}%` }"></div>
    </div>
  </div>

  <!-- Chart -->
  <div v-else-if="variant === 'chart'" class="ag-card p-5">
    <div class="ag-shimmer h-4 w-40"></div>
    <div class="flex items-end gap-4 h-44 mt-6">
      <div
        v-for="b in 6"
        :key="b"
        class="ag-shimmer flex-1"
        :style="{ height: `${30 + ((b * 23) % 60)}%` }"
      ></div>
    </div>
  </div>

  <!-- List -->
  <div v-else-if="variant === 'list'" class="space-y-3">
    <div v-for="r in rows" :key="r" class="flex items-center gap-3">
      <div class="ag-shimmer h-10 w-10 !rounded-full shrink-0"></div>
      <div class="flex-1 space-y-2">
        <div class="ag-shimmer h-3 w-2/3"></div>
        <div class="ag-shimmer h-3 w-1/3"></div>
      </div>
    </div>
  </div>

  <!-- Text -->
  <div v-else class="space-y-3">
    <div v-for="r in rows" :key="r" class="ag-shimmer h-4" :style="{ width: `${100 - ((r * 13) % 40)}%` }"></div>
  </div>
</template>
