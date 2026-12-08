<script setup>
import { computed, provide, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { parseOpenListIds } from '@/components/domains/openListQuery'
import { createDomainSource } from './domainSource'
import { useDomainLists } from './domainListsQuery'
import { errorMessage, useDesignPreferences } from './preferences'
import DesignDomainList from './components/DesignDomainList.vue'
import DesignListDialog from './components/DesignListDialog.vue'
import DesignImportDialog from './components/DesignImportDialog.vue'
import DesignImportHistory from './components/DesignImportHistory.vue'
import { allauthStore } from '@/allauthStore'
import { updateQuery, useUrlQuery } from './urlState'

const { dashboard } = useDesignPreferences()
const auth = allauthStore()
const accountPending = computed(
  () => dashboard.user.is_authenticated && dashboard.user.account_id == null,
)
const { t, locale } = useI18n()
const source = createDomainSource()
provide('designDomainSource', source)
const notification = ref('')
provide('designNotify', (message) => {
  notification.value = message
})
const { data, isLoading, isFetching, error: queryError, refresh, remove } = useDomainLists(source)
const lists = computed(() => data.value?.lists || [])
const maximum = computed(() => data.value?.maximum_domains_per_list ?? 10000)
const error = computed(() => (queryError.value ? errorMessage(queryError.value) : ''))
const route = useRoute()
const router = useRouter()
const search = useUrlQuery('q')
const filter = useUrlQuery('type', 'any', { values: ['any', 'web', 'mail'] })
const opened = computed({
  get: () => parseOpenListIds(route.query).map(Number),
  set: (value) => updateQuery(router, { open: value.length ? value.map(String) : undefined }),
})
const creating = ref(false)
const importing = ref(route.query.import === '1')
const importRevision = ref(0)
const visibleLists = computed(() =>
  lists.value.filter(
    (list) =>
      (!search.value || list.name.toLowerCase().includes(search.value.toLowerCase())) &&
      (filter.value === 'any' || list.scan_type === filter.value || list.scan_type === 'all'),
  ),
)
const domainCount = computed(() => lists.value.reduce((sum, list) => sum + (list.num_urls || 0), 0))
const automaticCount = computed(
  () =>
    lists.value.filter((list) => list.enable_scans && list.automated_scan_frequency !== 'disabled')
      .length,
)
const scanFilters = computed(() => [
  { title: t('All scan types'), value: 'any' },
  { title: t('Website'), value: 'web' },
  { title: t('Email'), value: 'mail' },
])
async function saved(list) {
  creating.value = false
  await refresh()
  opened.value = [...new Set([...opened.value, list.id])]
  notification.value = t('Domain list created.')
}
async function changed() {
  importRevision.value++
  await refresh()
}
function removed(id) {
  opened.value = opened.value.filter((value) => value !== id)
  return remove(id)
}
function clearFilters() {
  search.value = ''
  filter.value = 'any'
}
function closeImport() {
  importing.value = false
  if ('import' in route.query) updateQuery(router, { import: undefined })
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t('Domains') }}</h1>
      <div v-if="dashboard.user.is_authenticated && !accountPending" class="design-actions">
        <v-btn variant="outlined" prepend-icon="$upload" @click="importing = true">{{
          t('Import spreadsheet')
        }}</v-btn>
        <v-btn color="primary" variant="flat" prepend-icon="$plus" @click="creating = true">{{
          t('New list')
        }}</v-btn>
      </div>
    </div>
    <v-alert v-if="!dashboard.user.is_authenticated" type="info" variant="tonal">
      {{ t('Sign in to manage your domain lists.') }}
      <template #append
        ><v-btn to="/account/login?next=%2Fdomains" variant="text">{{
          t('Sign in')
        }}</v-btn></template
      >
    </v-alert>
    <v-alert v-else-if="accountPending && auth.lastError" type="error" variant="tonal" role="alert"
      >{{ t('Unable to load the dashboard account.') }}
      <v-btn variant="text" @click="auth.refreshAuth()">{{ t('Retry') }}</v-btn></v-alert
    >
    <v-progress-linear
      v-else-if="accountPending"
      indeterminate
      color="secondary"
      :aria-label="t('Loading account')"
    />
    <template v-else>
      <div class="design-stat-grid">
        <v-card class="design-stat"
          ><strong>{{ lists.length }}</strong
          ><span>{{ t('Domain lists') }}</span></v-card
        >
        <v-card class="design-stat"
          ><strong>{{ domainCount.toLocaleString(locale) }}</strong
          ><span>{{ t('Domains managed') }}</span></v-card
        >
        <v-card class="design-stat"
          ><strong>{{ automaticCount }}</strong
          ><span>{{ t('Scheduled lists') }}</span></v-card
        >
      </div>
      <div class="design-list-tools">
        <v-text-field
          v-model="search"
          :label="t('Find a list')"
          prepend-inner-icon="$search"
          hide-details
          clearable
          density="compact"
          class="design-list-search"
        />
        <v-select
          v-model="filter"
          :items="scanFilters"
          :label="t('Scan type')"
          hide-details
          density="compact"
          style="max-width: 220px"
        />
        <span class="design-list-count design-muted">{{
          t(visibleLists.length === 1 ? '{count} list' : '{count} lists', {
            count: visibleLists.length,
          })
        }}</span>
        <v-btn
          icon="$refresh"
          variant="text"
          :aria-label="t('Refresh domain lists')"
          :loading="isFetching"
          @click="refresh()"
        />
      </div>
      <v-alert v-if="error" type="error" variant="tonal" role="alert"
        >{{ error }} <v-btn variant="text" @click="refresh()">{{ t('Retry') }}</v-btn></v-alert
      >
      <v-progress-linear
        v-if="isLoading"
        indeterminate
        color="secondary"
        :aria-label="t('Loading domain lists')"
      />
      <v-expansion-panels
        v-model="opened"
        multiple
        variant="accordion"
        style="gap: 1rem"
        :aria-label="t('Domain lists')"
      >
        <DesignDomainList
          v-for="list in visibleLists"
          :key="list.id"
          :list="list"
          :maximum="maximum"
          :expanded="opened.includes(list.id)"
          @changed="refresh()"
          @removed="removed"
        />
      </v-expansion-panels>
      <v-card v-if="!isLoading && !error && !visibleLists.length" class="design-empty">
        <v-icon icon="$folder" color="secondary" size="44" />
        <h2>{{ t(lists.length ? 'No lists match your search' : 'No domain lists yet') }}</h2>
        <p class="design-muted">
          {{
            t(
              lists.length
                ? 'Try another list name or scan type.'
                : 'Create your first list or import a spreadsheet.',
            )
          }}
        </p>
        <v-btn v-if="!lists.length" color="primary" variant="flat" @click="creating = true">{{
          t('Create your first list')
        }}</v-btn>
        <v-btn v-else variant="outlined" @click="clearFilters">{{ t('Clear filters') }}</v-btn>
      </v-card>
      <DesignImportHistory :revision="importRevision" @changed="changed" />
      <DesignListDialog v-if="creating" @close="creating = false" @saved="saved" />
      <DesignImportDialog
        v-if="importing"
        mode="spreadsheet"
        @close="closeImport"
        @changed="changed"
        @accepted="importRevision++"
      />
    </template>
    <v-snackbar
      :model-value="!!notification"
      :timeout="5000"
      class="design-toast"
      @update:model-value="!$event && (notification = '')"
      >{{ notification
      }}<template #actions
        ><v-btn
          icon="$close"
          variant="text"
          :aria-label="t('Dismiss notification')"
          @click="notification = ''" /></template
    ></v-snackbar>
  </div>
</template>
