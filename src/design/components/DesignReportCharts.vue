<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTheme } from 'vuetify'
import { hierarchy, metricText } from '../reportModel'
import DesignChart from './DesignChart.vue'
const props = defineProps({
  reports: { type: Array, required: true },
  preferences: { type: Object, default: () => ({}) },
})
const { t, locale } = useI18n()
const theme = useTheme()
const category = ref('overview')
const format = ref('bar')
const combine = ref(false)
const average = ref(false)
watch(
  [() => props.preferences, category],
  ([value, selected]) => {
    average.value =
      value[selected === 'overview' ? props.reports[0]?.report_type : selected]
        ?.show_dynamic_average ?? false
  },
  { immediate: true },
)
const groups = computed(() => hierarchy(props.reports[0]?.report_type, locale.value))
const options = computed(() => [
  { title: t('All standards'), value: 'overview' },
  ...groups.value.map((group) => ({ title: group.label, value: group.key })),
])
const fields = computed(() =>
  category.value === 'overview'
    ? groups.value
        .filter((group) => !group.key.includes('legacy'))
        .flatMap((group) => group.fields)
        .map((field) => field.name)
    : (groups.value.find((group) => group.key === category.value)?.categories || [])
        .flatMap((group) => group.fields)
        .map((field) => field.name),
)
const statuses = computed(() =>
  [
    ['ok', 'Passed', 'success'],
    ['high', 'Failed', 'error'],
    ['medium', 'Warning', 'warning'],
    ['low', 'Informational', 'info'],
    ['not_applicable', 'Not applicable', null],
    ['not_testable', 'Not testable', null],
    ['error_in_test', 'Test error', 'error'],
  ].map(([key, title, color], index) => ({
    key: `pct_${key}`,
    title: t(title),
    color: color
      ? theme.current.value.colors[color]
      : index === 4
        ? theme.current.value.dark
          ? '#b0bec5'
          : '#607d8b'
        : theme.current.value.dark
          ? '#79868c'
          : '#abb8bf',
  })),
)
const summaries = computed(() =>
  props.reports.map((report) => ({
    report,
    categories: groups.value
      .filter((group) => !group.key.includes('legacy'))
      .map((group) => ({
        key: group.key,
        title: group.label,
        value: report.calculation?.statistics_per_issue_type?.[group.key]?.pct_ok ?? null,
      }))
      .filter((group) => group.value != null),
  })),
)
const chartData = computed(() => {
  const metrics = fields.value.filter(
    (field) =>
      props.preferences[field]?.visible !== false &&
      props.reports.some((report) => report.calculation?.statistics_per_issue_type?.[field]),
  )
  const sets =
    combine.value && props.reports.length > 1
      ? [{ name: t('Combined reports'), reports: props.reports }]
      : props.reports.map((report) => ({
          name: `${report.urllist_name} · #${report.id}`,
          reports: [report],
        }))
  return sets.map((set) => {
    const labels = metrics.map((field) => metricText(field, locale.value))
    const series = statuses.value.map((status) => {
      const values = metrics.map(
        (field) =>
          set.reports.reduce(
            (sum, report) =>
              sum +
              (Number(report.calculation?.statistics_per_issue_type?.[field]?.[status.key]) || 0),
            0,
          ) / set.reports.length,
      )
      if (average.value && metrics.length)
        values.push(values.reduce((sum, value) => sum + value, 0) / metrics.length)
      return { name: status.title, values, color: status.color }
    })
    if (average.value && metrics.length) labels.push(t('Average'))
    return { name: set.name, labels, series }
  })
})
</script>
<template>
  <section aria-labelledby="design-standard-adoption-title" class="design-section">
    <h2 id="design-standard-adoption-title">{{ t('Standards adoption') }}</h2>
    <div v-for="summary in summaries" :key="summary.report.id" class="design-section">
      <h3 v-if="reports.length > 1">
        {{ summary.report.urllist_name }} · #{{ summary.report.id }}
      </h3>
      <div class="design-adoption-grid">
        <v-card
          v-for="category in summary.categories"
          :key="category.key"
          class="design-adoption-card"
          ><h3>{{ category.title }}</h3>
          <v-progress-circular
            :model-value="Number(category.value)"
            color="secondary"
            :size="90"
            :width="8"
            :aria-label="
              t('{metric}: {count}% passed', {
                metric: category.title,
                count: Number(category.value).toFixed(1),
              })
            "
            ><strong>{{ Math.round(Number(category.value)) }}%</strong></v-progress-circular
          ><span>{{ t('Passed') }}</span></v-card
        >
      </div>
    </div>
    <v-card class="design-report-charts design-section"
      ><div class="design-report-filters">
        <v-select v-model="category" :items="options" :label="t('Chart category')" /><v-select
          v-model="format"
          :items="[
            { title: t('Bar charts'), value: 'bar' },
            { title: t('Donut charts'), value: 'doughnut' },
          ]"
          :label="t('Chart format')"
        />
      </div>
      <div class="design-actions">
        <v-switch
          v-if="reports.length > 1"
          v-model="combine"
          :label="t('Combine reports as an average')"
          hide-details
        /><v-switch v-model="average" :label="t('Include metric average')" hide-details />
      </div>
      <template v-for="chart in chartData" :key="chart.name"
        ><DesignChart
          v-if="format === 'bar'"
          :title="chart.name"
          :labels="chart.labels"
          :series="chart.series"
          type="bar"
          stacked
          percentage />
        <div v-else class="design-donut-grid">
          <DesignChart
            v-for="(label, index) in chart.labels"
            :key="label"
            :title="`${chart.name}: ${label}`"
            :labels="chart.series.map((series) => series.name)"
            :series="[
              {
                name: t('Percentage'),
                values: chart.series.map((series) => series.values[index]),
                colors: chart.series.map((series) => series.color),
              },
            ]"
            type="doughnut"
            percentage
          /></div
      ></template>
    </v-card>
  </section>
</template>
