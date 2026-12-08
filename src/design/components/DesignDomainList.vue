<script setup>
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQueryClient } from '@tanstack/vue-query'
import { accountQueryKey } from '../workspaceQueries'
import { errorMessage, formatDate, useDesignPreferences } from '../preferences'
import { frequencyLabel, scanTypeLabel, isListScanning } from '../domainSource'
import DesignDomainTable from './DesignDomainTable.vue'
import DesignListDialog from './DesignListDialog.vue'
import DesignImportDialog from './DesignImportDialog.vue'
import DesignImportHistory from './DesignImportHistory.vue'

const props = defineProps({
  list: { type: Object, required: true },
  expanded: Boolean,
  maximum: { type: Number, default: 10000 },
})
const emit = defineEmits(['changed', 'removed'])
const { t, locale } = useI18n()
const source = inject('designDomainSource')
const notify = inject('designNotify')
const { dashboard } = useDesignPreferences()
const queryClient = useQueryClient()
const current = ref({ ...props.list })
const domains = ref([])
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const settings = ref(false)
const importing = ref('')
const confirming = ref('')
const importRevision = ref(0)
const ready = computed(() => current.value.enable_scans && current.value.scan_now_available)
const requested = ref(false)
let requestedFrom = null
const scanning = computed(() => requested.value || isListScanning(current.value))
let timer
let active = true
let domainRevision = 0
watch(
  () => props.list,
  (value) => {
    current.value = { ...value }
    if (isListScanning(value) || value.last_scan_id !== requestedFrom) requested.value = false
  },
)
async function refreshDomains() {
  const revision = ++domainRevision
  loading.value = true
  error.value = ''
  try {
    const data = await source.domains(props.list.id)
    if (active && revision === domainRevision) {
      domains.value = data
      current.value.num_urls = data.length
    }
  } catch (failure) {
    if (active && revision === domainRevision) error.value = errorMessage(failure)
  } finally {
    if (active && revision === domainRevision) loading.value = false
  }
}
async function poll() {
  clearTimeout(timer)
  if (!active || !props.expanded) return
  try {
    const status = await source.scanStatus(props.list.id)
    if (active) {
      const changed =
        status.last_scan_id !== current.value.last_scan_id ||
        status.last_report_id !== current.value.last_report_id
      Object.assign(current.value, status)
      if (isListScanning(status) || status.last_scan_id !== requestedFrom) requested.value = false
      if (changed) emit('changed')
    }
  } catch {
    /* Interactive requests display errors; transient scan polling is retried. */
  }
  if (active && props.expanded) timer = setTimeout(poll, scanning.value ? 5000 : 60000)
}
watch(
  () => props.expanded,
  (value) => {
    clearTimeout(timer)
    if (value) {
      refreshDomains()
      poll()
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  active = false
  clearTimeout(timer)
})
async function changed() {
  importRevision.value++
  await refreshDomains()
  emit('changed')
}
async function saved() {
  settings.value = false
  notify(t('List settings saved.'))
  emit('changed')
}
async function confirm() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (confirming.value === 'delete') {
      await source.deleteList(current.value.id)
      emit('removed', current.value.id)
      notify(t('Domain list deleted.'))
    } else {
      await source.scan(current.value.id)
      queryClient.invalidateQueries({
        queryKey: accountQueryKey(dashboard.user.account_id, 'scans'),
      })
      requestedFrom = current.value.last_scan_id
      requested.value = true
      notify(t('Scan requested.'))
      poll()
      emit('changed')
    }
    confirming.value = ''
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
async function download() {
  busy.value = true
  error.value = ''
  try {
    const { blob, filename } = await source.download(
      current.value.id,
      current.value.name.replace(/[\\/:*?"<>|]/g, '-'),
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <v-expansion-panel :value="list.id" class="design-domain-list" :data-list-id="list.id">
    <v-expansion-panel-title>
      <div class="design-list-heading">
        <div class="design-list-icon">
          <v-icon
            :icon="
              current.scan_type === 'mail'
                ? '$email'
                : current.scan_type === 'all'
                  ? '$folder'
                  : '$web'
            "
          />
        </div>
        <div>
          <div class="design-list-name">{{ current.name }}</div>
          <div class="design-list-title-meta">
            {{
              t(current.num_urls === 1 ? '{count} domain' : '{count} domains', {
                count: current.num_urls || 0,
              })
            }}
            · {{ t(scanTypeLabel(current.scan_type)) }}
          </div>
        </div>
        <div v-if="scanning" class="design-list-badges">
          <v-chip size="small" color="info" prepend-icon="$refresh">{{ t('Scanning') }}</v-chip>
        </div>
      </div>
    </v-expansion-panel-title>
    <v-expansion-panel-text class="design-list-body">
      <dl class="design-list-metadata">
        <div>
          <dt>{{ t('Last scan') }}</dt>
          <dd>
            <router-link v-if="current.last_report_id" :to="`/report/${current.last_report_id}`">{{
              formatDate(current.last_scan, locale) || t('Latest report')
            }}</router-link>
            <template v-else>{{
              formatDate(current.last_scan, locale) || t('Not yet scanned')
            }}</template>
            <span v-if="current.last_scan"> · {{ current.last_scan_state || 'finished' }}</span>
          </dd>
        </div>
        <div>
          <dt>{{ t('Schedule') }}</dt>
          <dd>{{ t(frequencyLabel(current.automated_scan_frequency)) }}</dd>
          <dd v-if="current.automated_scan_frequency !== 'disabled' && current.scheduled_next_scan">
            {{ t('Next: {date}', { date: formatDate(current.scheduled_next_scan, locale) }) }}
          </dd>
        </div>
        <div>
          <dt>{{ t('Report sharing') }}</dt>
          <dd>
            {{
              t(
                current.automatically_share_new_reports
                  ? 'New reports shared automatically'
                  : 'Reports are private',
              )
            }}
          </dd>
          <dd
            v-if="
              current.automatically_share_new_reports &&
              current.default_public_share_code_for_new_reports
            "
          >
            {{ t('Share code required') }}
          </dd>
          <dd>
            <v-btn
              variant="text"
              size="small"
              class="design-inline-action"
              @click="settings = true"
              >{{ t('Edit sharing settings') }}</v-btn
            >
          </dd>
        </div>
      </dl>
      <div class="design-actions">
        <v-btn color="primary" variant="flat" prepend-icon="$plus" @click="importing = 'text'">{{
          t('Add domains')
        }}</v-btn>
        <v-btn
          variant="outlined"
          prepend-icon="$search"
          :disabled="!ready || scanning || !current.num_urls || current.num_urls > maximum || busy"
          @click="confirming = 'scan'"
          >{{
            t(scanning ? 'Scanning' : !current.enable_scans ? 'Scanning paused' : 'Scan now')
          }}</v-btn
        >
        <v-btn variant="text" prepend-icon="$settings" @click="settings = true">{{
          t('List settings')
        }}</v-btn>
        <v-menu attach="#design-content"
          ><template #activator="{ props: menuProps }"
            ><v-btn
              v-bind="menuProps"
              variant="text"
              append-icon="$chevron"
              :aria-label="t('More actions for {name}', { name: current.name })"
              >{{ t('More') }}</v-btn
            ></template
          >
          <v-list role="menu" :aria-label="t('Actions for {name}', { name: current.name })">
            <v-list-item
              role="menuitem"
              :title="t('Upload a spreadsheet')"
              prepend-icon="$upload"
              @click="importing = 'spreadsheet'"
            />
            <v-list-item
              v-if="dashboard.config.app?.subdomain_suggestion?.enabled"
              role="menuitem"
              :title="t('Discover subdomains')"
              prepend-icon="$web"
              @click="importing = 'discover'"
            />
            <v-list-item
              role="menuitem"
              :title="t('Find www domains')"
              prepend-icon="$search"
              :disabled="!current.num_urls"
              @click="importing = 'www'"
            />
            <v-list-item
              role="menuitem"
              :title="t('Download list')"
              prepend-icon="$download"
              :disabled="!current.num_urls || busy"
              @click="download"
            />
            <v-list-item
              v-if="current.last_report_id"
              role="menuitem"
              :title="t('Latest report')"
              prepend-icon="$report"
              :to="`/report/${current.last_report_id}`"
            />
            <v-list-item
              role="menuitem"
              :title="t('Refresh domains')"
              prepend-icon="$refresh"
              @click="refreshDomains"
            />
            <v-divider /><v-list-item
              role="menuitem"
              :title="t('Delete list')"
              prepend-icon="$trash"
              base-color="error"
              @click="confirming = 'delete'"
            />
          </v-list>
        </v-menu>
      </div>
      <v-alert
        v-if="current.num_urls > maximum || current.list_warnings?.length"
        type="warning"
        variant="tonal"
        class="design-section"
        >{{
          current.num_urls > maximum
            ? t('This list exceeds the limit of {maximum} domains.', { maximum })
            : t('Some domains in this list need attention. Check their scan eligibility below.')
        }}</v-alert
      >
      <v-alert v-if="error" type="error" variant="tonal" class="design-section" role="alert"
        >{{ error }} <v-btn variant="text" @click="refreshDomains">{{ t('Retry') }}</v-btn></v-alert
      >
      <template v-if="domains.length || loading"
        ><DesignDomainTable
          :list="current"
          :domains="domains"
          :loading="loading"
          @changed="changed"
      /></template>
      <div v-else-if="!error" class="design-empty">
        <v-icon icon="$folder" color="secondary" size="42" />
        <h2>{{ t('Your list is ready for its first domains') }}</h2>
        <p class="design-muted">
          {{ t('Paste domain names or import a spreadsheet to get started.') }}
        </p>
        <v-btn
          color="secondary"
          variant="outlined"
          prepend-icon="$plus"
          @click="importing = 'text'"
          >{{ t('Add your first domains') }}</v-btn
        >
      </div>
      <DesignImportHistory
        v-if="expanded"
        :list-id="list.id"
        :revision="importRevision"
        @changed="changed"
      />
    </v-expansion-panel-text>
    <DesignListDialog v-if="settings" :list="current" @close="settings = false" @saved="saved" />
    <DesignImportDialog
      v-if="importing"
      :list="current"
      :mode="importing"
      @close="importing = ''"
      @changed="changed"
      @accepted="importRevision++"
    />
    <v-dialog
      :model-value="!!confirming"
      :persistent="busy"
      :aria-labelledby="`design-list-confirm-${list.id}`"
      @update:model-value="!$event && (confirming = '')"
    >
      <v-card
        ><v-card-title tag="h2" :id="`design-list-confirm-${list.id}`">{{
          t(confirming === 'delete' ? 'Delete this domain list?' : 'Start a scan?')
        }}</v-card-title
        ><v-card-text>
          <p v-if="confirming === 'delete'">
            {{
              t(
                'Delete {name} and remove all {count} domains from this list? Previously generated reports are retained.',
                { name: current.name, count: current.num_urls || 0 },
              )
            }}
          </p>
          <p v-else>
            {{
              t(
                'Request a {type} scan for the eligible domains in {name}. Progress will appear in the scan monitor.',
                { type: t(scanTypeLabel(current.scan_type)).toLowerCase(), name: current.name },
              )
            }}
          </p>
          <v-alert v-if="error" type="error" variant="tonal" role="alert">{{
            error
          }}</v-alert> </v-card-text
        ><v-card-actions
          ><v-btn variant="text" :disabled="busy" @click="confirming = ''">{{ t('Cancel') }}</v-btn
          ><v-btn
            :color="confirming === 'delete' ? 'error' : 'primary'"
            variant="flat"
            :loading="busy"
            @click="confirm"
            >{{ t(confirming === 'delete' ? 'Delete list' : 'Start scan') }}</v-btn
          ></v-card-actions
        ></v-card
      >
    </v-dialog>
  </v-expansion-panel>
</template>
