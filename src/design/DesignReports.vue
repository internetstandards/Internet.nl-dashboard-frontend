<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQueries, useQuery } from '@tanstack/vue-query'
import http from '@/httpclient'
import { dashboardStore } from '@/dashboardStore'
import { accountQueryKey } from './workspaceQueries'
import { reportIdFromInput } from './reportModel'
import { groupReports } from './reportIndex'
import { useUrlQuery } from './urlState'
import DesignQueryState from './components/DesignQueryState.vue'
import DesignReportSet from './components/DesignReportSet.vue'
const { t } = useI18n()
const props = defineProps({ embedded: Boolean, publicOnly: Boolean })
const route = useRoute()
const router = useRouter()
const dashboard = dashboardStore()
const scope = useUrlQuery(
  'collection',
  props.publicOnly || !dashboard.user.is_authenticated ? 'public' : 'account',
  { values: ['account', 'public'] },
)
const search = useUrlQuery('q')
const scanType = useUrlQuery('type', 'all', { values: ['all', 'web', 'mail'] })
const reportLink = ref('')
const validation = ref('')
const published = computed(
  () =>
    props.publicOnly ||
    !dashboard.user.is_authenticated ||
    route.name === 'design-published' ||
    scope.value === 'public',
)
const path = computed(() =>
  route.name === 'design-published'
    ? `/api/v1/public-reports/accounts/${route.params.account}${route.params.list_id ? `/urllists/${route.params.list_id}` : ''}`
    : published.value
      ? '/api/v1/public-reports'
      : '/api/v1/reports',
)
const { data, isPending, isFetching, error, refetch } = useQuery({
  queryKey: computed(() =>
    accountQueryKey(dashboard.user.account_id ?? 'guest', 'report-index', path.value),
  ),
  queryFn: async ({ signal }) => (await http.get(path.value, { signal })).data,
})
const reports = computed(() => {
  const raw =
    route.name === 'design-published'
      ? (data.value || []).flatMap((set) =>
          (set.reports || []).map((report) => ({
            ...report,
            urllist_id: set.list.id,
            urllist_name: set.list.name,
          })),
        )
      : data.value || []
  return raw.filter(
    (report) =>
      (!search.value ||
        (report.urllist_name || report.urllist__name || report.list_name || '')
          .toLowerCase()
          .includes(search.value.toLowerCase())) &&
      (scanType.value === 'all' || (report.report_type || report.type) === scanType.value),
  )
})
// Account indexes do not include scores. Fetch compact timeline series rather
// than loading every complete report, and bound the size of each request URL.
const timelinePaths = computed(() => {
  if (published.value) return []
  const paths = []
  for (const type of ['web', 'mail']) {
    const ids = [
      ...new Set(
        reports.value
          .filter((report) => (report.report_type || report.type) === type)
          .map((report) => report.urllist_id)
          .filter((id) => id != null),
      ),
    ].sort((a, b) => a - b)
    for (let index = 0; index < ids.length; index += 50)
      paths.push(
        `/api/v1/urllists/${ids.slice(index, index + 50).join(',')}/timeline-graph/${type}`,
      )
  }
  return paths
})
const timelines = useQueries({
  queries: computed(() =>
    timelinePaths.value.map((path) => ({
      queryKey: accountQueryKey(dashboard.user.account_id, 'report-timeline', path),
      staleTime: 60000,
      queryFn: async ({ signal }) => (await http.get(path, { signal })).data,
    })),
  ),
})
const scores = computed(
  () =>
    new Map(
      timelines.value.flatMap((query) =>
        Array.isArray(query.data)
          ? query.data.flatMap((series) =>
              (series.data || []).map((point) => [
                String(point.report),
                point.average_internet_nl_score,
              ]),
            )
          : [],
      ),
    ),
)
const groups = computed(() =>
  groupReports(reports.value, { published: published.value, scores: scores.value }),
)
function openShared() {
  const code = reportIdFromInput(reportLink.value)
  validation.value = code ? '' : t('Enter a valid report link or ID.')
  if (code) router.push({ name: 'design-shared-report', params: { report: code } })
}
</script>
<template>
  <div>
    <div class="design-heading">
      <component :is="embedded ? 'h2' : 'h1'">{{
        embedded
          ? t('public-reports.page.Public reports')
          : t(route.name === 'design-published' ? 'Published reports' : 'Reports')
      }}</component>
      <v-btn variant="outlined" prepend-icon="$refresh" :loading="isFetching" @click="refetch()">{{
        t('Refresh reports')
      }}</v-btn>
    </div>
    <p v-if="published" class="design-section">{{ t('public-reports.page.introduction') }}</p>
    <div class="design-list-tools">
      <v-text-field
        v-model="search"
        :label="t('Find a report')"
        prepend-inner-icon="$search"
        clearable
        hide-details
        density="compact"
      />
      <v-select
        v-model="scanType"
        :label="t('Scan type')"
        :items="[
          { title: t('All scan types'), value: 'all' },
          { title: t('Website'), value: 'web' },
          { title: t('Email'), value: 'mail' },
        ]"
        hide-details
        density="compact"
        class="design-short-filter"
      />
      <v-select
        v-if="!publicOnly && dashboard.user.is_authenticated && route.name !== 'design-published'"
        v-model="scope"
        :label="t('Report collection')"
        :items="[
          { title: t('Account reports'), value: 'account' },
          { title: t('Published reports'), value: 'public' },
        ]"
        hide-details
        density="compact"
        class="design-short-filter"
      />
    </div>
    <DesignQueryState :loading="isPending" :error="error" @retry="refetch()" />
    <DesignQueryState
      v-for="(timeline, index) in timelines.filter((query) => query.error)"
      :key="index"
      :error="timeline.error"
      @retry="timeline.refetch()"
    />
    <v-card
      v-for="group in groups"
      :key="group.key"
      class="design-report-group design-form-card design-section"
    >
      <component :is="embedded ? 'h3' : 'h2'" class="design-wrap">{{ group.name }}</component>
      <DesignReportSet
        v-for="set in group.sets"
        :key="set.key"
        :set="set"
        :heading-level="embedded ? 4 : 3"
      />
    </v-card>
    <v-card v-if="!isPending && !error && !groups.length" class="design-empty"
      ><h2>{{ t('No reports match your search') }}</h2></v-card
    >
    <v-card class="design-form-card design-section"
      ><form class="design-compare-form" @submit.prevent="openShared">
        <v-text-field
          v-model="reportLink"
          :label="t('Open a shared report link or code')"
          :error-messages="validation"
          hide-details="auto"
          density="compact"
        />
        <v-btn type="submit" color="primary" variant="flat">{{ t('Open shared report') }}</v-btn>
      </form></v-card
    >
  </div>
</template>
