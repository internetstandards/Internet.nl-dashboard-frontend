<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTheme } from 'vuetify'
import DesignDataTable from './DesignDataTable.vue'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'
Chart.register(
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend,
)
const props = defineProps({
  title: { type: String, required: true },
  labels: { type: Array, required: true },
  series: { type: Array, required: true },
  type: { type: String, default: 'line' },
  percentage: Boolean,
  stacked: Boolean,
  pointLinks: { type: Array, default: () => [] },
})
const emit = defineEmits(['open-point'])
const { t, locale } = useI18n()
const theme = useTheme()
const canvas = ref(null)
let chart
const colors = computed(() => [
  theme.current.value.colors.secondary,
  theme.current.value.colors.success,
  theme.current.value.colors.warning,
  theme.current.value.colors.error,
  theme.current.value.colors.info,
])
function draw() {
  if (!canvas.value) return
  chart?.destroy()
  const text =
    theme.current.value.colors['on-surface'] || (theme.current.value.dark ? '#fff' : '#191919')
  const datasets = props.series.map((series, index) => ({
    label: series.name,
    data: series.values,
    borderColor: series.color || colors.value[index % colors.value.length],
    backgroundColor: series.colors || series.color || colors.value[index % colors.value.length],
    borderWidth: props.type === 'line' ? 2 : 0,
    pointRadius: props.labels.length > 60 ? 0 : 2,
    tension: 0.1,
  }))
  chart = new Chart(canvas.value, {
    type: props.type,
    data: { labels: props.labels, datasets },
    plugins: [
      {
        id: 'design-background',
        beforeDraw(chart) {
          const { ctx, width, height } = chart
          ctx.save()
          ctx.globalCompositeOperation = 'destination-over'
          ctx.fillStyle =
            theme.current.value.colors.surface || (theme.current.value.dark ? '#121212' : '#fff')
          ctx.fillRect(0, 0, width, height)
          ctx.restore()
        },
      },
    ],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      onClick: (_event, points) => {
        const point = points[0]
        if (point && props.pointLinks[point.index])
          emit('open-point', props.pointLinks[point.index])
      },
      locale: locale.value,
      plugins: {
        legend: {
          display: props.series.length > 1 || props.type === 'doughnut',
          labels: { color: text },
        },
      },
      scales:
        props.type === 'doughnut'
          ? undefined
          : {
              x: {
                stacked: props.stacked,
                ticks: { color: text, maxTicksLimit: 12 },
                grid: { display: false },
              },
              y: {
                stacked: props.stacked,
                beginAtZero: true,
                max: props.percentage ? 100 : undefined,
                ticks: { color: text, precision: 0 },
                grid: { color: theme.current.value.dark ? '#ffffff25' : '#00000018' },
              },
            },
    },
  })
}
function download() {
  if (!chart) return
  const link = document.createElement('a')
  link.download = `${props.title.replace(/[^\p{L}\p{N}]+/gu, '-')}.png`
  link.href = chart.toBase64Image()
  link.click()
}
onMounted(draw)
watch(
  [() => props.labels, () => props.series, () => props.type, () => theme.name.value, locale],
  draw,
  { deep: true },
)
onBeforeUnmount(() => chart?.destroy())
</script>
<template>
  <figure class="design-chart">
    <figcaption>{{ title }}</figcaption>
    <div class="design-chart-canvas"><canvas ref="canvas" aria-hidden="true" /></div>
    <div class="design-actions">
      <v-btn
        variant="text"
        size="small"
        prepend-icon="$download"
        :aria-label="`${t('Download chart')} ${title}`"
        @click="download"
        >{{ t('Download chart') }}</v-btn
      >
    </div>
    <details class="design-disclosure">
      <summary>{{ t('Show chart data') }}</summary>
      <DesignDataTable :label="title" density="compact" class="design-chart-data"
        ><caption>
          {{
            title
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ t('Period or metric') }}</th>
            <th v-for="(series, index) in props.series" :key="index" scope="col">
              {{ series.name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(label, index) in labels" :key="index">
            <th scope="row">{{ label }}</th>
            <td v-for="(series, seriesIndex) in props.series" :key="seriesIndex">
              {{
                Number(series.values[index] || 0).toLocaleString(locale, {
                  maximumFractionDigits: 1,
                })
              }}{{ percentage ? '%' : '' }}
            </td>
          </tr>
        </tbody></DesignDataTable
      >
    </details>
  </figure>
</template>
