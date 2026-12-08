<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useUrlQuery } from '../urlState'
import { dateTime, useMobileTableHeaders } from '../workspaceQueries'
import { scanTypeLabel } from '../domainSource'
import DesignChart from './DesignChart.vue'
const props = defineProps({
  set: { type: Object, required: true },
  headingLevel: { type: Number, default: 3 },
})
const { t, locale } = useI18n()
const router = useRouter()
const storedPage = useUrlQuery(`page_${props.set.key}`, 1)
const pages = computed(() => Math.max(1, Math.ceil(props.set.reports.length / 3)))
const page = computed({
  get: () => Math.min(storedPage.value, pages.value),
  set: (value) => {
    storedPage.value = value
  },
})
const label = computed(() =>
  t('Reports for {list}: {type}', { list: props.set.name, type: t(scanTypeLabel(props.set.type)) }),
)
const mobileHeaders = useMobileTableHeaders(label)
const headers = computed(() => [
  { key: 'score', title: t('Score'), sortable: false },
  { key: 'count', title: t('Domains'), sortable: false },
  { key: 'at_when', title: t('Date'), sortable: false },
  { key: 'open', title: t('Actions'), sortable: false },
])
const history = computed(() =>
  [...props.set.reports]
    .reverse()
    .filter((report) => report.score != null && Number.isFinite(Number(report.score))),
)
</script>
<template>
  <section class="design-report-set">
    <component :is="`h${headingLevel}`"
      ><v-icon :icon="set.type === 'mail' ? '$email' : '$web'" size="22" aria-hidden="true" />
      {{ t(scanTypeLabel(set.type)) }}</component
    >
    <DesignChart
      v-if="history.length"
      class="design-report-trend"
      :title="
        t('Score trend for {list}: {type}', { list: set.name, type: t(scanTypeLabel(set.type)) })
      "
      :labels="history.map((report) => dateTime(report.at_when, locale))"
      :series="[{ name: t('Score'), values: history.map((report) => Number(report.score)) }]"
      :point-links="history.map((report) => report.to)"
      type="line"
      percentage
      @open-point="router.push($event)"
    />
    <v-data-table
      v-model:page="page"
      :items="set.reports"
      :headers="headers"
      :header-props="mobileHeaders"
      :items-per-page="3"
      hide-default-footer
      :mobile-breakpoint="650"
      :aria-label="label"
    >
      <template #item.score="{ item }"
        ><span v-if="item.score != null" class="design-report-score-cell"
          ><v-progress-circular
            :model-value="Number(item.score)"
            :size="26"
            :width="4"
            color="secondary"
            aria-hidden="true"
          />{{ Number(item.score).toLocaleString(locale, { maximumFractionDigits: 1 }) }}%</span
        ><span v-else>—</span></template
      >
      <template #item.at_when="{ item }"
        ><router-link :to="item.to">{{ dateTime(item.at_when, locale) }}</router-link></template
      >
      <template #item.open="{ item }"
        ><v-btn
          :to="item.to"
          color="primary"
          variant="flat"
          size="small"
          :aria-label="`${t('Open report')} ${t('for {list} from {date}', {
            list: set.name,
            date: dateTime(item.at_when, locale),
          })}`"
          >{{ t('Open report') }}</v-btn
        ></template
      >
    </v-data-table>
    <v-pagination
      v-if="pages > 1"
      v-model="page"
      :length="pages"
      :total-visible="5"
      :aria-label="label"
      class="design-section"
    />
  </section>
</template>
