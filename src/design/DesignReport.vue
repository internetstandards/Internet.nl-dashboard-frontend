<script setup>
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQueries, useQuery } from '@tanstack/vue-query'
import http from '@/httpclient'
import { dashboardStore } from '@/dashboardStore'
import { problemTypes } from '@/apiProblems'
import { errorMessage } from './preferences'
import { accountQueryKey, dateTime } from './workspaceQueries'
import { scanTypeLabel } from './domainSource'
import { reportIdFromInput } from './reportModel'
import { storedReportCode, rememberReportCode } from './sharedReportAccess'
import { useReportPreferences } from './reportPreferences'
import DesignQueryState from './components/DesignQueryState.vue'
import DesignReportCharts from './components/DesignReportCharts.vue'
import DesignReportMetrics from './components/DesignReportMetrics.vue'
import DesignReportSharing from './components/DesignReportSharing.vue'
const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const dashboard = dashboardStore()
const { preferences } = useReportPreferences()
const wide = inject('designWideContent')
onBeforeUnmount(() => {
  if (wide) wide.value = false
})
const shared = computed(() => route.meta.shared === true)
const comparisonInput = ref('')
const validation = ref('')
const codeDrafts = ref({})
const invalidCodes = ref({})
const downloading = ref(false)
const downloadError = ref('')
const ids = computed(() =>
  [route.params.report, route.params.compare_with, route.params.compare_with_2].filter(Boolean),
)
const latest = useQuery({
  queryKey: computed(() => [
    'design',
    'latest-report',
    route.params.list_id,
    route.params.type || '',
  ]),
  enabled: computed(() => route.name === 'design-latest'),
  queryFn: async ({ signal }) => {
    const path = `/api/v1/public-reports/urllists/${route.params.list_id}/latest${route.params.type ? `/${route.params.type}` : ''}`
    const data = (await http.get(path, { signal })).data
    return data
  },
})
watch(
  () => latest.data.value?.latest_report_public_report_code,
  (code) => {
    if (code && route.name === 'design-latest')
      router.replace({ name: 'design-shared-report', params: { report: code }, query: route.query })
  },
  { immediate: true },
)
const queries = useQueries({
  queries: computed(() =>
    ids.value.map((id) => ({
      queryKey: accountQueryKey(
        dashboard.user.account_id ?? 'guest',
        shared.value ? 'shared-report' : 'report',
        id,
      ),
      enabled: shared.value || dashboard.user.is_authenticated,
      staleTime: Infinity,
      queryFn: async ({ signal }) => {
        const path = `/api/v1/${shared.value ? 'public-reports' : 'reports'}/${encodeURIComponent(id)}`
        const code = shared.value && (dashboard.public_share_codes[id] || storedReportCode(id))
        try {
          return code
            ? (await http.post(path, { share_code: code }, { signal })).data
            : (await http.get(path, { signal })).data
        } catch (error) {
          if (
            shared.value &&
            error.response?.status === 403 &&
            error.response.data?.type === problemTypes.REPORT_ACCESS_DENIED &&
            error.response.data.report
          )
            return { ...error.response.data.report, locked: true }
          throw error
        }
      },
    })),
  ),
})
const reports = computed(() =>
  queries.value.map((query) => query.data).filter((report) => report && !report.locked),
)
const locked = computed(() =>
  queries.value
    .map((query, index) => ({ report: query.data, id: ids.value[index], query }))
    .filter((item) => item.report?.locked),
)
const loading = computed(
  () =>
    queries.value.some((query) => query.isPending) ||
    (route.name === 'design-latest' && latest.isPending.value),
)
const failures = computed(() => queries.value.filter((query) => query.error))
const primary = computed(() =>
  queries.value[0]?.data && !queries.value[0].data.locked ? queries.value[0].data : null,
)
const comparison = computed(() =>
  queries.value[1]?.data && !queries.value[1].data.locked ? queries.value[1].data : null,
)
async function unlock(item) {
  if (!codeDrafts.value[item.id]?.trim()) return
  dashboard.public_share_codes = {
    ...dashboard.public_share_codes,
    [item.id]: codeDrafts.value[item.id],
  }
  const result = await item.query.refetch()
  invalidCodes.value[item.id] = !!result.data?.locked
  if (!result.data?.locked && !result.error) rememberReportCode(item.id, codeDrafts.value[item.id])
}
function compare() {
  const id = reportIdFromInput(comparisonInput.value, shared.value)
  validation.value = !id
    ? t('Enter a valid report link or ID.')
    : id === route.params.report
      ? t('Choose a different report to compare.')
      : ''
  if (validation.value) return
  router.push({
    name: shared.value ? 'design-shared-report' : 'design-report',
    params: { report: route.params.report, compare_with: id },
    query: route.query,
  })
}
function removeComparison() {
  router.push({
    name: shared.value ? 'design-shared-report' : 'design-report',
    params: { report: route.params.report },
    query: route.query,
  })
}
async function download(type) {
  if (downloading.value || !primary.value) return
  downloading.value = true
  downloadError.value = ''
  try {
    const response = await http.get(`/api/v1/reports/${primary.value.id}/spreadsheets/${type}`, {
      responseType: 'blob',
    })
    const url = URL.createObjectURL(response.data),
      link = document.createElement('a')
    link.href = url
    link.download = `${primary.value.urllist_name.replace(/[\\/:*?"<>|]/g, '-')}-${primary.value.id}.${type}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (failure) {
    downloadError.value = errorMessage(failure)
  } finally {
    downloading.value = false
  }
}
</script>
<template>
  <div class="design-report">
    <div class="design-heading">
      <h1>{{ t(shared ? 'Shared report' : 'Report') }}</h1>
      <div class="design-actions">
        <v-btn to="/reports" variant="text" prepend-icon="$back">{{ t('Reports') }}</v-btn
        ><v-btn
          v-if="primary && !shared"
          :to="`/domains?open=${primary.urllist_id}#${primary.urllist_id}`"
          variant="outlined"
          >{{ t('Open list') }}</v-btn
        >
      </div>
    </div>
    <DesignQueryState :loading="loading" :error="latest.error.value" @retry="latest.refetch()" />
    <DesignQueryState
      v-for="(failure, index) in failures"
      :key="index"
      :error="failure.error"
      @retry="failure.refetch()"
    />
    <v-card v-for="item in locked" :key="item.id" class="design-form-card design-section"
      ><h2>{{ item.report.urllist_name }}</h2>
      <p>
        {{ dateTime(item.report.at_when, locale) }} ·
        {{ t('Report #{id}', { id: item.report.id }) }}
      </p>
      <p>{{ t('This shared report requires an access code.') }}</p>
      <form class="design-access-form" @submit.prevent="unlock(item)">
        <v-text-field
          v-model="codeDrafts[item.id]"
          :label="t('Access code for {name}', { name: item.report.urllist_name })"
          type="password"
          autocomplete="off"
          :error-messages="invalidCodes[item.id] ? t('The access code was not accepted.') : []"
        /><v-btn color="primary" variant="flat" type="submit" :loading="item.query.isFetching">{{
          t('Open report')
        }}</v-btn>
      </form></v-card
    >
    <v-card
      v-if="!loading && !failures.length && !locked.length && !reports.length"
      class="design-empty"
      ><h2>{{ t('No report available') }}</h2></v-card
    >
    <template v-if="primary">
      <div class="design-report-summary-grid">
        <v-card v-for="report in reports" :key="report.id" class="design-report-summary"
          ><div>
            <h2>{{ report.urllist_name }}</h2>
            <p>
              {{ t(scanTypeLabel(report.report_type)) }} · {{ dateTime(report.at_when, locale) }}
            </p>
            <p>
              {{
                t(report.total_urls === 1 ? '{count} domain' : '{count} domains', {
                  count: Number(report.total_urls || 0).toLocaleString(locale),
                })
              }}
              · {{ t('Report #{id}', { id: report.id }) }}
            </p>
          </div>
          <div class="design-report-score">
            <strong
              >{{
                Number(report.average_internet_nl_score).toLocaleString(locale, {
                  maximumFractionDigits: 1,
                })
              }}%</strong
            ><span>{{ t('Average score') }}</span>
          </div></v-card
        >
      </div>
      <v-card class="design-form-card design-section"
        ><form class="design-compare-form" @submit.prevent="compare">
          <v-text-field
            v-model="comparisonInput"
            :label="
              t(shared ? 'Compare with a shared report link or code' : 'Compare with report ID')
            "
            :error-messages="validation"
            hide-details="auto"
            density="compact"
          /><v-btn variant="outlined" type="submit">{{ t('Compare reports') }}</v-btn
          ><v-btn v-if="route.params.compare_with" variant="text" @click="removeComparison">{{
            t('Remove comparison')
          }}</v-btn>
        </form></v-card
      >
      <v-alert
        v-if="comparison && comparison.report_type !== primary.report_type"
        type="warning"
        variant="tonal"
        class="design-section"
        >{{
          t(
            'These reports use different scan types. Compare reports of the same type for matching metrics.',
          )
        }}</v-alert
      >
      <DesignReportCharts :reports="reports" :preferences="shared ? {} : preferences" />
      <div class="design-actions design-section">
        <v-switch v-model="wide" :label="t('Use full page width')" hide-details /><template
          v-if="!shared"
          ><v-btn
            variant="outlined"
            prepend-icon="$download"
            :loading="downloading"
            @click="download('xlsx')"
            >{{ t('Download XLSX') }}</v-btn
          ><v-btn variant="text" :disabled="downloading" @click="download('csv')">{{
            t('Download CSV')
          }}</v-btn></template
        >
      </div>
      <v-alert v-if="downloadError" type="error" variant="tonal" role="alert">{{
        downloadError
      }}</v-alert>
      <DesignReportMetrics
        :preferences="shared ? {} : preferences"
        :report="primary"
        :comparison="comparison?.report_type === primary.report_type ? comparison : null"
      />
      <DesignReportSharing v-if="!shared" :report="primary" @changed="queries[0].refetch()" />
    </template>
  </div>
</template>
