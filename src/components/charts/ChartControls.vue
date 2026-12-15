<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="chart-controls d-print-none" :class="{below}" @keydown.esc="onEscape">
    <!-- Keep the same table in the accessibility tree in both views. -->
    <div
      :id="panelId"
      ref="panel"
      class="chart-panel"
      :class="{'visually-hidden': !open}"
      :tabindex="open ? 0 : undefined"
      :role="open ? 'region' : undefined"
      :aria-label="open ? table.caption : undefined"
    >
      <ChartDataTable v-bind="table" :show-caption="open" />
    </div>
    <div class="chart-actions">
      <button
        ref="toggle"
        type="button"
        :aria-controls="panelId"
        :aria-expanded="open"
        :aria-label="actionLabel + ' – ' + table.caption"
        :title="actionLabel"
        @click="showTable(!open)"
      >
        <i-bi-x-lg v-if="open" aria-hidden="true" />
        <i-bi-table v-else aria-hidden="true" />
      </button>
      <button
        type="button"
        :aria-label="downloadLabel + ' – ' + table.caption"
        :title="downloadLabel"
        @click="$emit('download')"
      >
        <i-bi-download aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onDeactivated, ref, useId} from 'vue'
import ChartDataTable from './ChartDataTable.vue'
import i18n from '@/i18n'

defineProps<{
  table: InstanceType<typeof ChartDataTable>['$props']
  below: boolean
}>()
defineEmits(['download'])

const panelId = useId()
const panel = ref<HTMLDivElement | null>(null)
const toggle = ref<HTMLButtonElement | null>(null)
const open = ref(false)
const actionLabel = computed(() => open.value ? i18n.global.t('domain.batch.close') : i18n.global.t('chart.donut.table'))
const downloadLabel = computed(() => i18n.global.t('report.nested-report-charts.download_graph'))

async function showTable(visible: boolean) {
  open.value = visible
  await nextTick()
  if (visible && panel.value) {
    panel.value.scrollTop = 0
    panel.value.scrollLeft = 0
    panel.value.focus()
  } else {
    toggle.value?.focus()
  }
}

function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.preventDefault()
  event.stopPropagation()
  showTable(false)
}

onDeactivated(() => { open.value = false })
</script>

<style scoped>
.chart-controls {
  --action-height: 40px;
}
.chart-actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.25rem;
  height: var(--action-height);
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
}
.below {
  margin-top: auto;
  padding-top: 0.375rem;
}
.below .chart-actions {
  position: relative;
}
button {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  background: transparent;
  color: #154273;
  border: 0;
  border-radius: 0.375rem;
  font-size: 1rem;
}
button:hover, button:focus-visible, button[aria-expanded="true"] {
  background: #e1f3fc;
}
button:focus-visible, .chart-panel:focus-visible {
  outline: 3px solid #154273;
  outline-offset: -3px;
}
.chart-panel {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: white;
  border: 1px solid #cbd9e6;
  border-radius: 0.5rem;
  overflow: auto;
  container-type: inline-size;
  scroll-margin-top: 6rem;
}
.below .chart-panel {
  bottom: var(--action-height);
}
.chart-controls:not(.below) .chart-panel {
  top: var(--action-height);
}
</style>
