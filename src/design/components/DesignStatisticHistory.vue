<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { historyYears, monthlyTrend } from '../statisticsModel'
import DesignChart from './DesignChart.vue'
import DesignDataTable from './DesignDataTable.vue'
const props = defineProps({
  title: { type: String, required: true },
  data: { type: Object, required: true },
})
const { t, locale } = useI18n()
const years = computed(() => historyYears(props.data))
const months = computed(() =>
  Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(locale.value, { month: 'short' }).format(new Date(2026, month, 1)),
  ),
)
const trend = computed(() => monthlyTrend(props.data))
</script>
<template>
  <v-card class="design-statistic-history"
    ><h2>{{ title }}</h2>
    <p>{{ t('Total: {count}', { count: Number(data.total || 0).toLocaleString(locale) }) }}</p>
    <DesignChart
      v-if="trend.labels.length"
      :title="t('{title} over time', { title })"
      :labels="trend.labels"
      :series="[{ name: title, values: trend.values }]"
    />
    <DesignDataTable :label="t('{title} by year and month', { title })" density="compact"
      ><caption>
        {{
          t('{title} by year and month', { title })
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ t('Year') }}</th>
          <th scope="col">{{ t('Total') }}</th>
          <th v-for="month in months" :key="month" scope="col">{{ month }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="year in years" :key="year">
          <th scope="row">{{ year }}</th>
          <td>{{ Number(data.per_year?.[year] || 0).toLocaleString(locale) }}</td>
          <td v-for="month in 12" :key="month">
            {{ Number(data.per_month?.[year]?.[month] || 0).toLocaleString(locale) }}
          </td>
        </tr>
      </tbody></DesignDataTable
    >
    <p v-if="!years.length" class="design-muted">{{ t('No data available.') }}</p>
  </v-card>
</template>
