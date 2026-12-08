<script setup>
import { computed, inject, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQueryClient } from '@tanstack/vue-query'
import http from '@/httpclient'
import { dashboardStore } from '@/dashboardStore'
import { errorMessage } from './preferences'
import { accountQueryKey, dateTime, scanDuration } from './workspaceQueries'
import { useScans } from './scansQuery'
import { useUrlQuery } from './urlState'
import { scanPresentation } from './scanPresentation'
import DesignQueryState from './components/DesignQueryState.vue'
import DesignScanCard from './components/DesignScanCard.vue'
const { t, locale } = useI18n()
const dashboard = dashboardStore()
const notify = inject('designNotify')
const client = useQueryClient()
const search = useUrlQuery('q')
const filter = useUrlQuery('status', 'all', {
  values: ['all', 'active', 'finished', 'cancelled', 'error'],
})
const stopping = ref(null)
const busy = ref(false)
const error = ref('')
const { data, isPending, isFetching, error: queryError, refetch } = useScans()
const scans = computed(() => data.value || [])
const visible = computed(() =>
  scans.value.filter((scan) => {
    const status = scanPresentation(scan)
    return (
      (!search.value ||
        `${scan.id} ${scan.list_name}`.toLowerCase().includes(search.value.toLowerCase())) &&
      (filter.value === 'all' || status[filter.value])
    )
  }),
)
const filters = computed(() =>
  [
    ['all', 'All scans'],
    ['active', 'Active scans'],
    ['finished', 'Finished scans'],
    ['cancelled', 'Cancelled scans'],
    ['error', 'Scan errors'],
  ].map(([value, title]) => ({ value, title: t(title) })),
)
async function stop() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await http.delete(`/api/v1/scans/${stopping.value.id}`)
    stopping.value = null
    notify(t('Scan cancelled.'))
    await client.invalidateQueries({ queryKey: accountQueryKey(dashboard.user.account_id) })
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
function requestStop(scan) {
  stopping.value = scan
  error.value = ''
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t('scanmonitor.page.title') }}</h1>
      <v-btn variant="outlined" prepend-icon="$refresh" :loading="isFetching" @click="refetch()">{{
        t('Refresh scans')
      }}</v-btn>
    </div>
    <p class="design-section">{{ t('scanmonitor.page.intro') }}</p>
    <div class="design-list-tools">
      <v-text-field
        v-model="search"
        :label="t('Find a scan')"
        clearable
        prepend-inner-icon="$search"
        hide-details
        density="compact"
      /><v-select
        v-model="filter"
        :items="filters"
        :label="t('Scan status')"
        hide-details
        density="compact"
        class="design-short-filter"
      />
    </div>
    <DesignQueryState :loading="isPending" :error="queryError" @retry="refetch()" />
    <div class="design-scan-grid">
      <DesignScanCard
        v-for="scan in visible"
        :key="scan.id"
        :scan="scan"
        @stop="requestStop(scan)"
      />
    </div>
    <v-card v-if="!isPending && !queryError && !visible.length" class="design-empty"
      ><h2>{{ t(scans.length ? 'No scans match your search' : 'No recent scans') }}</h2>
      <v-btn to="/domains" color="primary" variant="flat">{{
        t('Open domain lists')
      }}</v-btn></v-card
    >
    <v-dialog
      :model-value="!!stopping"
      :persistent="busy"
      aria-labelledby="design-stop-title"
      @update:model-value="!$event && (stopping = null)"
    >
      <v-card v-if="stopping"
        ><v-card-title id="design-stop-title" tag="h2">{{ t('Cancel this scan?') }}</v-card-title
        ><v-card-text>
          <p>
            {{ t('Cancel scan {id} for {list}?', { id: stopping.id, list: stopping.list_name }) }}
          </p>
          <dl class="design-details">
            <dt>{{ t('Started') }}</dt>
            <dd>{{ dateTime(stopping.started_on, locale) }}</dd>
            <dt>{{ t('Runtime') }}</dt>
            <dd>{{ scanDuration(stopping) }}</dd>
          </dl>
          <v-alert v-if="error" type="error" variant="tonal" role="alert">{{
            error
          }}</v-alert> </v-card-text
        ><v-card-actions
          ><v-btn variant="text" :disabled="busy" @click="stopping = null">{{
            t('Keep scanning')
          }}</v-btn
          ><v-btn color="error" variant="flat" :loading="busy" @click="stop">{{
            t('Cancel scan')
          }}</v-btn></v-card-actions
        ></v-card
      >
    </v-dialog>
  </div>
</template>
