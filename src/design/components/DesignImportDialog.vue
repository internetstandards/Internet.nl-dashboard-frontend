<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorMessage, useDesignPreferences } from '../preferences'
import DesignBatchProgress from './DesignBatchProgress.vue'
import { isDomainBatch } from '../domainSource'
const props = defineProps({
  list: { type: Object, default: null },
  mode: { type: String, default: 'text' },
})
const emit = defineEmits(['close', 'changed', 'accepted'])
const { t } = useI18n()
const source = inject('designDomainSource')
const { dashboard } = useDesignPreferences()
const mode = ref(props.mode)
const text = ref('')
const file = ref(null)
const dragging = ref(false)
const busy = ref(false)
const error = ref('')
const percentage = ref(0)
const batch = ref(null)
const initializing = ref(true)
const immediateResult = ref(false)
const supportsReview = computed(() => source.supportsBatchImports.value !== false)
const searchDomain = ref('')
const discoverySettings = dashboard.config.app?.subdomain_suggestion
const period = ref(discoverySettings?.default_period || 120)
const extendPeriod = discoverySettings?.default_extend_period || 90
const suggestions = ref([])
const selected = ref([])
const searched = ref(false)
const title = computed(() =>
  mode.value === 'www'
    ? t('Find www domains')
    : mode.value === 'discover'
      ? t('Discover subdomains')
      : props.list
        ? t('Add domains to {name}', { name: props.list.name })
        : t('Import domain lists'),
)
const selectedFile = computed(() => (Array.isArray(file.value) ? file.value[0] : file.value))
async function submit() {
  if (busy.value) return
  if (mode.value === 'text' && !text.value.trim()) return
  if (mode.value === 'spreadsheet' && !selectedFile.value) return
  busy.value = true
  error.value = ''
  percentage.value = 0
  try {
    let result
    if (mode.value === 'spreadsheet')
      result = await source.upload(
        props.list?.id,
        selectedFile.value,
        (value) => (percentage.value = value),
      )
    else if (mode.value === 'www') result = await source.discoverWww(props.list.id)
    else
      result = await source.addDomains(
        props.list.id,
        mode.value === 'discover' ? selected.value.join('\n') : text.value,
      )
    if (isDomainBatch(result)) {
      batch.value = result
      emit('accepted')
    } else {
      if (result?.error === true || result?.success === false)
        throw new Error(result.message || t('Unable to submit the import.'))
      immediateResult.value = true
      emit('accepted')
      emit('changed')
    }
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
async function discover() {
  if (!searchDomain.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  searched.value = false
  selected.value = []
  try {
    suggestions.value = await source.suggestions(props.list.id, searchDomain.value, period.value)
    searched.value = true
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
function drop(event) {
  dragging.value = false
  if (!busy.value && event.dataTransfer?.files[0]) {
    file.value = event.dataTransfer.files[0]
    mode.value = 'spreadsheet'
  }
}
function searchOlder() {
  period.value += extendPeriod
  discover()
}
onMounted(async () => {
  try {
    await source.ensureBatchSupport()
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    initializing.value = false
  }
  if (mode.value === 'www' && supportsReview.value && !error.value) submit()
})
</script>
<template>
  <v-dialog
    :model-value="true"
    scrollable
    max-width="840"
    aria-labelledby="design-import-title"
    @update:model-value="!$event && emit('close')"
  >
    <v-card>
      <v-card-title id="design-import-title" tag="h2">{{ title }}</v-card-title>
      <v-card-text>
        <v-progress-linear v-if="initializing" indeterminate :aria-label="t('Loading')" />
        <v-alert v-if="immediateResult" type="success" variant="tonal" role="status">{{
          t('Import submitted. Refresh the list to see the results.')
        }}</v-alert>
        <template v-if="!batch && !immediateResult && !initializing">
          <v-alert v-if="!supportsReview" type="info" variant="tonal" class="design-section">{{
            t('This backend adds domains directly. Check your input before submitting.')
          }}</v-alert>
          <v-btn-toggle
            v-if="list && !['www', 'discover'].includes(mode)"
            v-model="mode"
            mandatory
            divided
            color="secondary"
            :aria-label="t('Import method')"
            class="design-section"
          >
            <v-btn value="text" prepend-icon="$plus">{{ t('Paste domains') }}</v-btn
            ><v-btn value="spreadsheet" prepend-icon="$upload">{{ t('Spreadsheet') }}</v-btn>
          </v-btn-toggle>
          <form
            class="design-section"
            @submit.prevent="mode === 'discover' ? discover() : submit()"
          >
            <template v-if="mode === 'text'">
              <p v-if="supportsReview">
                {{
                  t(
                    'Paste domain names, separated by spaces, commas or new lines. You can review the results before adding them.',
                  )
                }}
              </p>
              <v-textarea
                v-model="text"
                :label="t('Domain names')"
                placeholder="example.nl&#10;www.example.org"
                rows="7"
                :disabled="busy"
                autofocus
              />
            </template>
            <template v-if="mode === 'spreadsheet'">
              <p v-if="supportsReview">
                {{
                  t(
                    list
                      ? 'Upload domains into this list. Existing domains and tags are retained unless you explicitly replace the list.'
                      : 'Import a spreadsheet containing domains and list names. Review the destination lists before confirming.',
                  )
                }}
              </p>
              <div
                class="design-file-drop"
                :class="{ 'is-dragging': dragging }"
                @dragover.prevent="dragging = true"
                @dragleave.prevent="dragging = false"
                @drop.prevent="drop"
              >
                <v-icon icon="$upload" size="40" color="secondary" />
                <p>{{ t('Drop a spreadsheet here, or choose a file.') }}</p>
                <v-file-input
                  v-model="file"
                  :label="t('Spreadsheet file')"
                  accept=".csv,.xls,.xlsx,.ods"
                  :disabled="busy"
                  hide-details
                  show-size
                />
              </div>
              <p class="design-small design-muted">
                {{ t('CSV, XLSX, XLS and ODS files are supported.') }}
                <a
                  href="/static_frontend/sample_spreadsheets/microsoft_office_spreadsheet_with_example_data.xlsx"
                  download
                  >{{ t('Download an example spreadsheet') }}</a
                >
              </p>
            </template>
            <template v-if="mode === 'discover'">
              <p>
                {{
                  t(
                    'Find subdomains from certificate transparency records, then select the domains to add to this list.',
                  )
                }}
              </p>
              <v-text-field
                v-model="searchDomain"
                :label="t('Domain to search')"
                placeholder="example.nl"
                :disabled="busy"
                autofocus
              />
            </template>
            <v-progress-linear
              v-if="busy"
              :model-value="percentage"
              :indeterminate="mode !== 'spreadsheet' || !percentage"
              color="secondary"
              :aria-label="t('Preparing domain import')"
              class="design-section"
            />
            <div class="design-actions design-section">
              <v-btn
                v-if="mode !== 'www' || !supportsReview"
                color="primary"
                variant="flat"
                type="submit"
                :loading="busy"
                :disabled="
                  mode === 'www'
                    ? false
                    : mode === 'text'
                      ? !text.trim()
                      : mode === 'spreadsheet'
                        ? !selectedFile
                        : !searchDomain.trim()
                "
                >{{
                  t(
                    mode === 'discover'
                      ? 'Find subdomains'
                      : supportsReview
                        ? 'Check domains'
                        : mode === 'spreadsheet'
                          ? 'Import spreadsheet'
                          : mode === 'www'
                            ? 'Find and add www domains'
                            : 'Add domains',
                  )
                }}</v-btn
              >
            </div>
          </form>
          <template v-if="mode === 'discover' && searched">
            <p class="design-section" role="status">
              {{
                t('{count} subdomains found in the last {days} days.', {
                  count: suggestions.length,
                  days: period,
                })
              }}
            </p>
            <div class="design-actions">
              <v-btn variant="text" @click="selected = suggestions.map((item) => item.domain)">{{
                t('Select all')
              }}</v-btn
              ><v-btn variant="text" @click="selected = []">{{ t('Clear selection') }}</v-btn
              ><v-btn variant="text" :loading="busy" @click="searchOlder">{{
                t('Search older records')
              }}</v-btn>
            </div>
            <div style="max-height: 300px; overflow: auto">
              <v-checkbox
                v-for="item in suggestions"
                :key="item.domain"
                v-model="selected"
                :value="item.domain"
                :label="item.domain"
                hide-details
                density="compact"
              />
            </div>
            <v-btn
              v-if="suggestions.length"
              color="primary"
              variant="flat"
              :disabled="!selected.length"
              :loading="busy"
              @click="submit"
              >{{
                t(
                  !supportsReview
                    ? 'Add {count} selected domains'
                    : selected.length === 1
                      ? 'Check {count} selected domain'
                      : 'Check {count} selected domains',
                  { count: selected.length },
                )
              }}</v-btn
            >
          </template>
        </template>
        <v-alert v-if="error" type="error" variant="tonal" class="design-section" role="alert">{{
          error
        }}</v-alert>
        <DesignBatchProgress
          v-if="batch"
          :key="batch.id"
          :batch="batch"
          @changed="emit('changed')"
        />
      </v-card-text>
      <v-card-actions
        ><v-btn variant="text" @click="emit('close')">{{ t('Close') }}</v-btn></v-card-actions
      >
    </v-card>
  </v-dialog>
</template>
