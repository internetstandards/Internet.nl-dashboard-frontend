<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAccountQuery, useMobileTableHeaders } from './workspaceQueries'
import { previousMonthRange, normalizeUsers } from './statisticsModel'
import DesignQueryState from './components/DesignQueryState.vue'
import DesignStatisticHistory from './components/DesignStatisticHistory.vue'
const props = defineProps({ kind: { type: String, required: true } })
const { t, locale } = useI18n()
const mobileHeaders = useMobileTableHeaders(() => t('User activity'))
const titles = { usage: 'Usage statistics', action: 'Action statistics', user: 'User statistics' }
const filters = ref(previousMonthRange())
const applied = ref({ ...filters.value })
const validation = ref('')
const selectedVerbs = ref([])
const { data, isPending, isFetching, error, refetch } = useAccountQuery(
  () => `${props.kind}-statistics`,
  () => `/api/v1/admin/${props.kind}-statistics`,
  { admin: true, params: computed(() => (props.kind === 'user' ? applied.value : undefined)) },
)
const verbs = computed(() => [
  ...new Set([...(data.value?.verbs || []), ...Object.keys(data.value?.actions || {})]),
])
const users = computed(() => normalizeUsers(data.value))
const userHeaders = computed(() =>
  [
    ['name', 'User'],
    ['total', 'Total actions'],
    ['distinct', 'Distinct actions'],
    ['actions', 'Actions'],
  ].map(([key, title]) => ({ key, title: t(title), sortable: key !== 'actions' })),
)
const sections = computed(() => {
  const stats = data.value
  if (!stats) return []
  if (props.kind === 'action')
    return verbs.value
      .filter((verb) => !selectedVerbs.value.length || selectedVerbs.value.includes(verb))
      .map((verb) => ({ key: verb, title: verb, data: stats.actions[verb] }))
      .filter((section) => section.data)
  return [
    { key: 'scans', title: t('Scans'), data: stats.scans },
    { key: 'domains', title: t('Domains'), data: stats.domains },
    ...Object.entries(stats.actions || {}).map(([key, data]) => ({ key, title: key, data })),
  ].filter((section) => section.data)
})
const actionTotal = computed(() =>
  Object.values(data.value?.actions || {}).reduce(
    (sum, action) => sum + (Number(action.total) || 0),
    0,
  ),
)
function apply() {
  validation.value = ''
  if (
    !filters.value.startDate ||
    !filters.value.endDate ||
    filters.value.startDate > filters.value.endDate
  ) {
    validation.value = t('Start date must be before or equal to end date.')
    return
  }
  if (!Number.isInteger(Number(filters.value.maxRecords)) || Number(filters.value.maxRecords) < 1) {
    validation.value = t('Max records must be at least 1.')
    return
  }
  applied.value = { ...filters.value, maxRecords: Number(filters.value.maxRecords) }
}
function defaults() {
  filters.value = previousMonthRange()
  apply()
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t(titles[kind]) }}</h1>
      <v-btn prepend-icon="$refresh" variant="outlined" :loading="isFetching" @click="refetch()">{{
        t('Refresh statistics')
      }}</v-btn>
    </div>
    <v-card v-if="kind === 'user'" class="design-form-card design-section"
      ><form @submit.prevent="apply">
        <div class="design-statistics-filters">
          <v-text-field
            v-model="filters.startDate"
            :label="t('Start date')"
            type="date"
            required
          /><v-text-field
            v-model="filters.endDate"
            :label="t('End date')"
            type="date"
            required
          /><v-text-field
            v-model.number="filters.maxRecords"
            :label="t('Max records')"
            type="number"
            min="1"
            step="1"
            required
          />
        </div>
        <div class="design-actions">
          <v-btn type="submit" color="primary" variant="flat" :disabled="isFetching">{{
            t('Apply filters')
          }}</v-btn
          ><v-btn variant="text" :disabled="isFetching" @click="defaults">{{
            t('Last month defaults')
          }}</v-btn>
        </div>
        <v-alert
          v-if="validation"
          type="error"
          variant="tonal"
          role="alert"
          class="design-section"
          >{{ validation }}</v-alert
        >
      </form></v-card
    >
    <DesignQueryState :loading="isPending" :error="error" @retry="refetch()" />
    <template v-if="data">
      <template v-if="kind === 'user'">
        <p>
          {{
            t('{count} users from {start} to {end}', {
              count: users.length,
              start: data.start_date,
              end: data.end_date,
            })
          }}
        </p>
        <v-card
          ><v-data-table
            :items="users"
            :headers="userHeaders"
            :header-props="mobileHeaders"
            :items-per-page="25"
            :mobile-breakpoint="650"
            :aria-label="t('User activity')"
            ><template #item.actions="{ item }"
              ><details v-if="item.actions.length" class="design-disclosure">
                <summary>{{ t('View actions') }}</summary>
                <dl class="design-details">
                  <template v-for="action in item.actions" :key="action.name"
                    ><dt>{{ action.name }}</dt>
                    <dd>{{ action.count.toLocaleString(locale) }}</dd></template
                  >
                </dl>
              </details>
              <span v-else>—</span></template
            ></v-data-table
          ></v-card
        >
      </template>
      <template v-else-if="kind === 'usage'">
        <div class="design-stat-grid">
          <v-card class="design-stat"
            ><strong>{{ Number(data.users?.total || 0).toLocaleString(locale) }}</strong
            ><span>{{ t('Users') }}</span></v-card
          ><v-card class="design-stat"
            ><strong>{{ Number(data.lists?.total || 0).toLocaleString(locale) }}</strong
            ><span>{{ t('Domain lists') }}</span></v-card
          ><v-card class="design-stat"
            ><strong>{{ Number(data.domains?.total || 0).toLocaleString(locale) }}</strong
            ><span>{{ t('Domains') }}</span></v-card
          >
        </div>
        <v-card class="design-form-card design-section"
          ><h2>{{ t('Recent logins') }}</h2>
          <p class="design-muted">
            {{ t('Users stay signed in between visits, so logins do not count every visit.') }}
          </p>
          <v-table
            ><caption>
              {{
                t('Users who logged in within each period')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ t('Period') }}</th>
                <th scope="col">{{ t('Users') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="days in [1, 7, 14, 30, 90, 180, 365]" :key="days">
                <th scope="row">{{ t('Last {count} days', { count: days }) }}</th>
                <td>
                  {{
                    Number(data.users?.[`logged_in_the_past_${days}_days`] || 0).toLocaleString(
                      locale,
                    )
                  }}
                </td>
              </tr>
            </tbody></v-table
          ></v-card
        >
      </template>
      <template v-else
        ><div class="design-stat-grid">
          <v-card class="design-stat"
            ><strong>{{ actionTotal.toLocaleString(locale) }}</strong
            ><span>{{ t('Total actions') }}</span></v-card
          ><v-card class="design-stat"
            ><strong>{{ verbs.length }}</strong
            ><span>{{ t('Distinct actions') }}</span></v-card
          ><v-card class="design-stat"
            ><strong>{{ data.years?.join(' – ') || '—' }}</strong
            ><span>{{ t('Years covered') }}</span></v-card
          >
        </div>
        <v-autocomplete
          v-model="selectedVerbs"
          :items="verbs"
          :label="t('Filter actions')"
          multiple
          chips
          closable-chips
          clearable
          class="design-section"
      /></template>
      <DesignStatisticHistory
        v-for="section in sections"
        :key="section.key"
        :title="section.title"
        :data="section.data"
      />
    </template>
  </div>
</template>
