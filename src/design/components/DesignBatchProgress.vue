<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { errorMessage } from '../preferences'
const props = defineProps({ batch: { type: Object, required: true } })
const emit = defineEmits(['changed', 'updated'])
const { t } = useI18n()
const source = inject('designDomainSource')
const route = useRoute()
const current = ref(props.batch)
const rejections = ref([])
const corrections = ref({})
const listCorrections = ref({})
const rejectionSearch = ref('')
const loading = ref(false)
const acting = ref(false)
const error = ref('')
const replace = ref(false)
const confirmation = ref('')
const rejectionPage = ref(1)
let timer = null
let stopped = false
let revision = 0
let terminal = ''
const busy = computed(() => ['queued', 'running'].includes(current.value.status))
const cancellable = computed(() =>
  ['queued', 'running', 'review', 'failed'].includes(current.value.status),
)
const canReplace = computed(
  () =>
    current.value.target_list &&
    current.value.source === 'spreadsheet' &&
    current.value.status === 'review' &&
    !current.value.counts.added &&
    !current.value.counts.existing_done,
)
const hasCorrections = computed(() =>
  rejections.value.some(
    (item) =>
      corrections.value[item.id] !== item.raw_domain ||
      listCorrections.value[item.id] !== item.list_name,
  ),
)
const filteredRejections = computed(() =>
  rejections.value.filter(
    (item) =>
      !(rejectionSearch.value || '').trim() ||
      [item.raw_domain, item.reason, item.list_name, item.row]
        .join(' ')
        .toLowerCase()
        .includes(rejectionSearch.value.trim().toLowerCase()),
  ),
)
const visibleRejections = computed(() =>
  filteredRejections.value.slice((rejectionPage.value - 1) * 20, rejectionPage.value * 20),
)
const counts = computed(() =>
  [
    { label: 'Valid', value: current.value.counts.valid || 0, color: 'success' },
    {
      label: 'Already present',
      value: (current.value.counts.existing || 0) + (current.value.counts.existing_done || 0),
    },
    { label: 'Duplicates', value: current.value.counts.duplicate || 0 },
    {
      label: 'Needs attention',
      value: ['invalid', 'unresolvable', 'limit'].reduce(
        (sum, name) => sum + (current.value.counts[name] || 0),
        0,
      ),
      color: 'warning',
    },
  ].filter((item) => item.value),
)
const capacityWarnings = computed(() =>
  (current.value.limits || [])
    .map((item) =>
      replace.value && confirmation.value.trim().toLowerCase() === 'overwrite'
        ? {
            ...item,
            new: item.incoming,
            available: item.maximum,
            over_limit: Math.max(0, item.incoming - item.maximum),
          }
        : item,
    )
    .filter((item) => item.over_limit),
)
async function refresh(showLoading = false) {
  clearTimeout(timer)
  const version = ++revision
  if (showLoading) loading.value = true
  try {
    const data = await source.batch(current.value.id)
    if (stopped || version !== revision) return
    current.value = data
    error.value = ''
    emit('updated', data)
    if (!['completed', 'cancelled'].includes(data.status)) terminal = ''
    if (['completed', 'cancelled'].includes(data.status) && terminal !== data.status) {
      terminal = data.status
      emit('changed', data)
    }
    if (['review', 'completed'].includes(data.status)) {
      const rows = await source.rejections(data.id)
      if (stopped || version !== revision) return
      rejections.value = rows
      corrections.value = Object.fromEntries(rows.map((item) => [item.id, item.raw_domain]))
      listCorrections.value = Object.fromEntries(rows.map((item) => [item.id, item.list_name]))
    } else {
      rejections.value = []
    }
  } catch (failure) {
    if (!stopped && version === revision) error.value = errorMessage(failure)
  } finally {
    if (!stopped && version === revision) {
      loading.value = false
      if (busy.value) timer = setTimeout(refresh, 1500)
    }
  }
}
async function action(operation) {
  if (acting.value || loading.value) return
  acting.value = true
  error.value = ''
  clearTimeout(timer)
  revision++
  let payload = {}
  if (operation === 'corrections')
    payload = {
      corrections: rejections.value
        .filter(
          (item) =>
            corrections.value[item.id] !== item.raw_domain ||
            listCorrections.value[item.id] !== item.list_name,
        )
        .map((item) => ({
          id: item.id,
          value: corrections.value[item.id] ?? '',
          ...(!current.value.target_list ? { list_name: listCorrections.value[item.id] } : {}),
        })),
    }
  if (operation === 'confirm' && replace.value) {
    if (confirmation.value.trim().toLowerCase() !== 'overwrite') {
      acting.value = false
      return
    }
    payload = { overwrite: true, confirmation: confirmation.value }
  }
  try {
    await source.batchAction(current.value.id, operation, payload)
    replace.value = false
    confirmation.value = ''
    await refresh(true)
  } catch (failure) {
    error.value = errorMessage(failure)
    if (busy.value) timer = setTimeout(refresh, 1500)
  } finally {
    acting.value = false
  }
}
onMounted(() => refresh(true))
onBeforeUnmount(() => {
  stopped = true
  revision++
  clearTimeout(timer)
})
</script>
<template>
  <section
    class="design-batch"
    :aria-label="t('Import: {name}', { name: current.filename || t('Pasted domains') })"
    :aria-busy="loading || acting"
  >
    <div class="design-batch-head">
      <h3>{{ current.filename || t('Domain import') }}</h3>
      <v-chip
        size="small"
        :color="
          current.status === 'completed'
            ? 'success'
            : current.status === 'failed'
              ? 'error'
              : 'secondary'
        "
        >{{ t(current.status) }}</v-chip
      >
    </div>
    <v-progress-linear
      v-if="busy || loading"
      :model-value="current.percentage || 0"
      :indeterminate="loading || !current.total"
      color="secondary"
      height="8"
      rounded
      :aria-label="t('Domain import progress')"
    />
    <p v-if="busy" class="design-small design-section" role="status">
      {{ t(current.stage === 'addition' ? 'Adding domains' : 'Checking domains') }} ·
      {{ current.processed }} / {{ current.total || '…' }}.
      {{ t('You can close this dialog; the import continues in the background.') }}
    </p>
    <div v-if="counts.length" class="design-batch-counts">
      <v-chip v-for="item in counts" :key="item.label" :color="item.color" size="small"
        >{{ item.value }} {{ t(item.label).toLocaleLowerCase() }}</v-chip
      >
    </div>
    <v-alert v-if="current.status === 'completed'" type="success" variant="tonal" role="status"
      >{{ t(current.overwrite ? 'List replaced' : 'Import completed') }}.
      {{
        t(current.counts.added === 1 ? '{count} domain added.' : '{count} domains added.', {
          count: current.counts.added || 0,
        })
      }}</v-alert
    >
    <v-alert v-if="current.status === 'cancelled'" type="info" variant="tonal" role="status">{{
      t('Import cancelled. Domains already added are retained.')
    }}</v-alert>
    <v-alert v-if="current.status === 'failed'" type="error" variant="tonal">{{
      current.message || t('The import stopped. You can retry it below.')
    }}</v-alert>
    <v-alert
      v-for="limit in capacityWarnings"
      :key="limit.name"
      type="warning"
      variant="tonal"
      class="design-section"
      >{{
        t(
          '{name}: {count} new domains, with {available} places available. Your list limit is {maximum}.',
          {
            name: limit.name,
            count: limit.new,
            available: limit.available,
            maximum: limit.maximum,
          },
        )
      }}</v-alert
    >
    <template v-if="rejections.length">
      <h3 class="design-section">{{ t('Review rejected rows') }}</h3>
      <p class="design-small design-muted">
        {{
          t(
            'Correct a domain and check it again, or clear its value to leave it out of the import.',
          )
        }}
      </p>
      <v-text-field
        v-model="rejectionSearch"
        :label="t('Filter rejected rows')"
        prepend-inner-icon="$search"
        density="compact"
        clearable
        hide-details
        @update:model-value="rejectionPage = 1"
      />
      <div class="design-corrections">
        <v-table density="comfortable"
          ><thead>
            <tr>
              <th scope="col">{{ t('Row') }}</th>
              <th v-if="!current.target_list" scope="col">{{ t('List') }}</th>
              <th scope="col">{{ t('Domain') }}</th>
              <th scope="col">{{ t('Reason') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in visibleRejections" :key="item.id">
              <td>{{ item.row }}</td>
              <td v-if="!current.target_list">
                <v-text-field
                  v-model="listCorrections[item.id]"
                  :aria-label="t('List for row {row}', { row: item.row })"
                  density="compact"
                  hide-details
                  :disabled="acting"
                />
              </td>
              <td>
                <v-text-field
                  v-model="corrections[item.id]"
                  :aria-label="t('Domain for row {row}', { row: item.row })"
                  density="compact"
                  hide-details
                  clearable
                  :disabled="acting"
                  @click:clear="corrections[item.id] = ''"
                />
              </td>
              <td class="design-small">{{ item.reason }}</td>
            </tr>
          </tbody></v-table
        >
      </div>
      <div v-if="filteredRejections.length > 20" class="design-actions">
        <v-btn :disabled="rejectionPage === 1" @click="rejectionPage--">{{
          t('Previous rows')
        }}</v-btn
        ><span>{{ rejectionPage }} / {{ Math.ceil(filteredRejections.length / 20) }}</span
        ><v-btn
          :disabled="rejectionPage * 20 >= filteredRejections.length"
          @click="rejectionPage++"
          >{{ t('Next rows') }}</v-btn
        >
      </div>
    </template>
    <template v-if="canReplace">
      <v-switch
        v-model="replace"
        :label="t('Replace this list instead of adding to it')"
        hide-details
        :disabled="acting"
      />
      <template v-if="replace"
        ><v-alert type="warning" variant="tonal" class="design-section">{{
          t(
            'Domains missing from this spreadsheet will be removed from the list. Type overwrite to confirm.',
          )
        }}</v-alert
        ><v-text-field
          v-model="confirmation"
          :label="t('Type overwrite to confirm')"
          autocomplete="off"
          class="design-section"
      /></template>
    </template>
    <v-alert v-if="error" type="error" variant="tonal" class="design-section" role="alert"
      >{{ error }}
      <v-btn variant="text" @click="refresh(true)">{{ t('Retry loading') }}</v-btn></v-alert
    >
    <div class="design-actions design-section">
      <v-btn
        v-if="hasCorrections"
        color="secondary"
        variant="flat"
        :loading="acting"
        :disabled="loading"
        @click="action('corrections')"
        >{{ t('Check corrections') }}</v-btn
      >
      <v-btn
        v-if="current.status === 'review'"
        color="primary"
        variant="flat"
        :loading="acting"
        :disabled="
          loading ||
          hasCorrections ||
          (replace && confirmation.trim().toLowerCase() !== 'overwrite')
        "
        @click="action('confirm')"
        >{{ t(replace ? 'Replace list' : 'Resolve and add valid domains') }}</v-btn
      >
      <v-btn
        v-if="current.resumable"
        color="primary"
        :loading="acting"
        :disabled="loading"
        @click="action('retry')"
        >{{ t('Resume import') }}</v-btn
      >
      <v-btn
        v-if="cancellable"
        variant="text"
        color="error"
        :disabled="acting || loading"
        @click="action('cancel')"
        >{{ t('Cancel import') }}</v-btn
      >
      <v-btn
        v-for="list in current.lists || []"
        :key="list.id"
        :to="{ path: '/domains', query: { ...route.query, open: String(list.id) } }"
        variant="text"
        color="secondary"
        >{{ t('Open {name}', { name: list.name }) }}</v-btn
      >
    </div>
  </section>
</template>
