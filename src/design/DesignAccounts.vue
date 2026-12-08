<script setup>
import { computed, inject, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQueryClient } from '@tanstack/vue-query'
import http from '@/httpclient'
import { allauthStore } from '@/allauthStore'
import { dashboardStore } from '@/dashboardStore'
import { useAdminAccounts, useMobileTableHeaders } from './workspaceQueries'
import { errorMessage } from './preferences'
import DesignQueryState from './components/DesignQueryState.vue'
const { t } = useI18n()
const mobileHeaders = useMobileTableHeaders(() => t('Accounts'))
const dashboard = dashboardStore()
const notify = inject('designNotify')
const client = useQueryClient()
const search = ref('')
const accountName = (account) => account.name || t('Account #{id}', { id: account.id })
const switching = ref(null)
const failure = ref('')
const { data, isPending, isFetching, error, refetch } = useAdminAccounts()
const headers = computed(() =>
  [
    ['id', 'ID'],
    ['name', 'Account name'],
    ['scans', 'Scans'],
    ['lists', 'Lists'],
    ['users', 'Users'],
    ['actions', 'Actions'],
  ].map(([key, title]) => ({ key, title: t(title), sortable: key !== 'actions' })),
)
const accounts = computed(() =>
  (data.value?.accounts || []).filter(
    (item) =>
      !search.value ||
      `${item.id} ${item.name} ${(item.users || []).join(' ')}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
)
async function switchAccount(account) {
  if (switching.value || account.id === dashboard.user.account_id) return
  switching.value = account.id
  failure.value = ''
  try {
    await http.post(`/api/v1/admin/accounts/${account.id}/impersonation`)
    // Allauth's adapter supplies the account ID, rather than the user's ID.
    await allauthStore().refreshAuth()
    await client.invalidateQueries({ queryKey: ['design', 'accounts'] })
    notify(t('Now using account {name}.', { name: accountName(account) }))
  } catch (error) {
    failure.value = errorMessage(error)
  } finally {
    switching.value = null
  }
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t('Switch account') }}</h1>
      <v-btn to="/add-user" prepend-icon="$plus" variant="flat" color="primary">{{
        t('Add user')
      }}</v-btn>
    </div>
    <p>{{ t('Current account: {name}', { name: dashboard.user.account_name }) }}</p>
    <div class="design-list-tools">
      <v-text-field
        v-model="search"
        :label="t('Find an account or user')"
        prepend-inner-icon="$search"
        clearable
        hide-details
        density="compact"
      /><v-btn
        :loading="isFetching"
        prepend-icon="$refresh"
        variant="outlined"
        @click="refetch()"
        >{{ t('Refresh accounts') }}</v-btn
      >
    </div>
    <DesignQueryState :loading="isPending" :error="error" @retry="refetch()" />
    <v-alert v-if="failure" type="error" variant="tonal" role="alert" class="design-section">{{
      failure
    }}</v-alert>
    <v-card
      ><v-data-table
        :headers="headers"
        :header-props="mobileHeaders"
        :items="accounts"
        :loading="isPending || switching != null"
        :items-per-page="25"
        :mobile-breakpoint="650"
        :aria-label="t('Accounts')"
      >
        <template #item.name="{ item }"
          ><strong>{{ accountName(item) }}</strong></template
        >
        <template #item.users="{ item }"
          ><span class="design-wrap">{{ item.users?.join(', ') || '—' }}</span></template
        >
        <template #item.actions="{ item }"
          ><v-chip v-if="item.id === dashboard.user.account_id" size="small" color="success">{{
            t('Current account')
          }}</v-chip
          ><v-btn
            v-else
            variant="outlined"
            size="small"
            :loading="switching === item.id"
            :disabled="switching != null"
            :aria-label="t('Switch account to {name}', { name: accountName(item) })"
            @click="switchAccount(item)"
            >{{ t('Switch account') }}</v-btn
          ></template
        >
      </v-data-table></v-card
    >
  </div>
</template>
