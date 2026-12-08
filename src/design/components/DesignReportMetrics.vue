<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  metricText,
  hierarchy,
  ratingFor,
  reportScore,
  verdictInfo,
  compareRating,
  plainText,
  evidenceText,
} from '../reportModel'
import { dateTime, safeWebUrl } from '../workspaceQueries'
const props = defineProps({
  report: { type: Object, required: true },
  comparison: { type: Object, default: null },
  preferences: { type: Object, default: () => ({}) },
})
const { t, locale } = useI18n()
const search = ref('')
const category = ref('overview')
const resultFilter = ref('all')
const configuring = ref(false)
const metricSearch = ref('')
const hidden = ref([])
watch(
  () => props.preferences,
  (value) => {
    hidden.value = Object.keys(value).filter((key) => value[key]?.visible === false)
  },
  { immediate: true },
)
const selected = ref(null)
const sortBy = ref([{ key: 'url', order: 'asc' }])
const table = ref(null)
onMounted(() => table.value?.$el?.querySelector('.v-table__wrapper')?.setAttribute('tabindex', '0'))
const categories = computed(() => hierarchy(props.report.report_type, locale.value))
const options = computed(() => [
  { title: t('Overview'), value: 'overview' },
  ...categories.value.map((group) => ({ title: group.label, value: group.key })),
])
const selectedCategory = computed(() =>
  categories.value.find((group) => group.key === category.value),
)
const available = computed(() =>
  category.value === 'overview'
    ? categories.value
        .filter((group) => !group.key.includes('legacy'))
        .flatMap((group) => group.fields.map((field) => ({ ...field, group: group.label })))
    : (selectedCategory.value?.categories || []).flatMap((group) =>
        group.fields.map((field) => ({ ...field, group: group.label })),
      ),
)
const columns = computed(() =>
  available.value
    .filter((field) => !hidden.value.includes(field.name))
    .map((field) => ({ ...field, key: field.name, title: metricText(field.name, locale.value) })),
)
const headers = computed(() => [
  { key: 'url', title: t('Domain'), fixed: true, width: 200 },
  { key: 'score', title: t('Score'), width: 100 },
  ...columns.value.map((field) => ({ key: field.key, title: field.title, width: 145 })),
])
const previous = computed(
  () => new Map((props.comparison?.calculation?.urls || []).map((domain) => [domain.url, domain])),
)
const rows = computed(() =>
  (props.report.calculation?.urls || []).map((domain) => {
    const row = { url: domain.url, score: reportScore(domain), source: domain }
    for (const column of columns.value)
      row[column.key] = verdictInfo(ratingFor(domain, column.key), column.key).rank
    return row
  }),
)
const filtered = computed(() =>
  rows.value.filter((row) => {
    if (search.value && !row.url.toLowerCase().includes(search.value.toLowerCase())) return false
    if (resultFilter.value === 'all') return true
    return columns.value.some((column) => {
      const rating = ratingFor(row.source, column.key)
      if (resultFilter.value === 'failed') return verdictInfo(rating, column.key).label === 'Failed'
      return (
        compareRating(rating, ratingFor(previous.value.get(row.url), column.key), column.key) ===
        resultFilter.value
      )
    })
  }),
)
const settingFields = computed(() =>
  available.value.filter(
    (field) =>
      !metricSearch.value ||
      `${field.group} ${metricText(field.name, locale.value)}`
        .toLowerCase()
        .includes(metricSearch.value.toLowerCase()),
  ),
)
const detailRating = computed(() =>
  selected.value ? ratingFor(selected.value.domain, selected.value.metric) : null,
)
const detailExplanation = computed(() =>
  selected.value ? plainText(metricText(selected.value.metric, locale.value, 'explanation')) : '',
)
const detailEvidence = computed(() => evidenceText(detailRating.value))
const detailLink = computed(() =>
  safeWebUrl(detailRating.value?.internet_nl_url || detailRating.value?.evidence),
)
watch(category, () => {
  sortBy.value = [{ key: 'url', order: 'asc' }]
})
watch(
  () => props.comparison,
  (value) => {
    if (!value && ['Improved', 'Regressed'].includes(resultFilter.value)) resultFilter.value = 'all'
  },
)
function inspect(domain, metric) {
  selected.value = { domain, metric }
}
function changeHidden(metric, checked) {
  hidden.value = checked
    ? hidden.value.filter((key) => key !== metric)
    : [...new Set([...hidden.value, metric])]
}
</script>
<template>
  <v-card class="design-report-metrics">
    <div class="design-heading">
      <h2>{{ t('Domain results') }}</h2>
      <v-btn variant="text" prepend-icon="$settings" @click="configuring = true">{{
        t('Visible metrics')
      }}</v-btn>
    </div>
    <div class="design-report-filters">
      <v-text-field
        v-model="search"
        :label="t('Search domains')"
        prepend-inner-icon="$search"
        clearable
        hide-details
        density="compact"
      /><v-select
        v-model="category"
        :label="t('Metric category')"
        :items="options"
        hide-details
        density="compact"
      /><v-select
        v-model="resultFilter"
        :label="t('Result filter')"
        :items="[
          { title: t('All results'), value: 'all' },
          { title: t('Has failed tests'), value: 'failed' },
          ...(comparison
            ? [
                { title: t('Improved'), value: 'Improved' },
                { title: t('Regressed'), value: 'Regressed' },
              ]
            : []),
        ]"
        hide-details
        density="compact"
      />
    </div>
    <p class="design-muted design-small">
      {{ t('{visible} of {total} domains', { visible: filtered.length, total: rows.length }) }}
    </p>
    <v-data-table
      ref="table"
      v-model:sort-by="sortBy"
      :headers="headers"
      :items="filtered"
      :items-per-page="25"
      :items-per-page-options="[10, 25, 50, 100]"
      :mobile="false"
      :aria-label="t('Domain results')"
      class="design-report-table"
    >
      <template #item.url="{ item }"
        ><strong class="design-wrap">{{ item.url }}</strong
        ><span
          v-if="comparison && !previous.has(item.url)"
          class="design-muted design-small design-block"
          >{{ t('Not in comparison report') }}</span
        ></template
      >
      <template #item.score="{ item }"
        ><template v-if="item.score != null"
          ><a
            v-if="safeWebUrl(ratingFor(item.source, 'internet_nl_score')?.internet_nl_url)"
            :href="safeWebUrl(ratingFor(item.source, 'internet_nl_score')?.internet_nl_url)"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="
              t('Internet.nl result for {domain}: {score}%', {
                domain: item.url,
                score: item.score,
              })
            "
            >{{ item.score }}%</a
          ><strong v-else>{{ item.score }}%</strong
          ><span
            v-if="comparison && reportScore(previous.get(item.url)) != null"
            class="design-block design-small"
            >{{ t('Previous: {score}%', { score: reportScore(previous.get(item.url)) }) }}</span
          ></template
        ><span v-else>{{ t('No result') }}</span></template
      >
      <template v-for="column in columns" :key="column.key" #[`item.${column.key}`]="{ item }">
        <v-btn
          v-if="ratingFor(item.source, column.key)"
          variant="text"
          size="small"
          class="design-verdict-button"
          :color="verdictInfo(ratingFor(item.source, column.key), column.key).color"
          :aria-label="
            t('{domain}, {metric}: {result}. Show details.', {
              domain: item.url,
              metric: column.title,
              result: t(verdictInfo(ratingFor(item.source, column.key), column.key).label),
            })
          "
          @click="inspect(item.source, column.key)"
          >{{ t(verdictInfo(ratingFor(item.source, column.key), column.key).label) }}</v-btn
        ><span v-else class="design-muted">{{ t('No result') }}</span>
        <span
          v-if="
            comparison &&
            compareRating(
              ratingFor(item.source, column.key),
              ratingFor(previous.get(item.url), column.key),
              column.key,
            )
          "
          class="design-block design-small"
          >{{
            t(
              compareRating(
                ratingFor(item.source, column.key),
                ratingFor(previous.get(item.url), column.key),
                column.key,
              ),
            )
          }}</span
        >
      </template>
    </v-data-table>
    <details class="design-disclosure">
      <summary>{{ t('Result legend') }}</summary>
      <dl class="design-details">
        <dt>{{ t('Passed') }}</dt>
        <dd>{{ t('The test meets the standard.') }}</dd>
        <dt>{{ t('Failed') }}</dt>
        <dd>{{ t('The test does not meet the standard.') }}</dd>
        <dt>{{ t('Warning') }}</dt>
        <dd>{{ t('The test found an issue that needs attention.') }}</dd>
        <dt>{{ t('Informational') }}</dt>
        <dd>{{ t('The result provides additional information.') }}</dd>
        <dt>{{ t('Not testable') }}</dt>
        <dd>{{ t('The test could not be performed.') }}</dd>
        <dt>{{ t('No result') }}</dt>
        <dd>{{ t('This report contains no result for this test.') }}</dd>
      </dl>
    </details>
    <v-dialog
      v-model="configuring"
      aria-labelledby="design-metric-settings-title"
      scrollable
      max-width="760"
      ><v-card
        ><v-card-title id="design-metric-settings-title" tag="h2">{{
          t('Visible metrics')
        }}</v-card-title
        ><v-card-text tabindex="0"
          ><v-text-field
            v-model="metricSearch"
            :label="t('Find a metric')"
            prepend-inner-icon="$search"
            clearable />
          <div class="design-actions">
            <v-btn
              variant="text"
              @click="
                hidden = hidden.filter((key) => !available.some((field) => field.name === key))
              "
              >{{ t('Select all') }}</v-btn
            ><v-btn
              variant="text"
              @click="hidden = [...new Set([...hidden, ...available.map((field) => field.name)])]"
              >{{ t('Clear selection') }}</v-btn
            >
          </div>
          <v-checkbox
            v-for="field in settingFields"
            :key="field.name"
            :model-value="!hidden.includes(field.name)"
            :label="`${field.group}: ${metricText(field.name, locale)}`"
            hide-details
            @update:model-value="changeHidden(field.name, $event)" /></v-card-text
        ><v-card-actions
          ><v-btn color="primary" variant="flat" @click="configuring = false">{{
            t('Done')
          }}</v-btn></v-card-actions
        ></v-card
      ></v-dialog
    >
    <v-dialog
      :model-value="!!selected"
      aria-labelledby="design-verdict-title"
      scrollable
      max-width="800"
      @update:model-value="!$event && (selected = null)"
      ><v-card v-if="selected"
        ><v-card-title id="design-verdict-title" tag="h2">{{
          metricText(selected.metric, locale)
        }}</v-card-title
        ><v-card-text tabindex="0"
          ><h3 class="design-wrap">{{ selected.domain.url }}</h3>
          <v-chip :color="verdictInfo(detailRating, selected.metric).color">{{
            t(verdictInfo(detailRating, selected.metric).label)
          }}</v-chip>
          <p v-if="detailRating?.since" class="design-section">
            {{ t('Since: {date}', { date: dateTime(Number(detailRating.since) * 1000, locale) }) }}
          </p>
          <p class="design-report-explanation">{{ detailExplanation }}</p>
          <p
            v-if="
              detailRating?.translation &&
              typeof metricText(selected.metric, locale, 'rating') === 'object'
            "
          >
            {{
              plainText(
                metricText(selected.metric, locale, 'rating')[detailRating.translation] || '',
              )
            }}
          </p>
          <template v-if="detailEvidence"
            ><h3>{{ t('Evidence') }}</h3>
            <a v-if="detailLink" :href="detailLink" target="_blank" rel="noopener noreferrer">{{
              t('Open test result')
            }}</a>
            <pre v-else class="design-evidence">{{ detailEvidence }}</pre>
          </template></v-card-text
        ><v-card-actions
          ><v-btn variant="text" @click="selected = null">{{ t('Close') }}</v-btn></v-card-actions
        ></v-card
      ></v-dialog
    >
  </v-card>
</template>
