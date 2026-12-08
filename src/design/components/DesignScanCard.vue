<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { scanPresentation } from '../scanPresentation'
import { dateTime, scanDuration, safeWebUrl } from '../workspaceQueries'
import { scanTypeLabel } from '../domainSource'
const props = defineProps({ scan: { type: Object, required: true } })
defineEmits(['stop'])
const { t, te, locale } = useI18n()
const stateLabel = (state) => (te(state) ? t(state) : state)
const status = computed(() => scanPresentation(props.scan))
const badge = computed(() =>
  status.value.cancelled
    ? 'Cancelled'
    : status.value.finished
      ? 'Finished'
      : status.value.error
        ? 'Scan error'
        : status.value.state === 'requested'
          ? 'Queued'
          : 'Scanning',
)
const statusUrl = computed(
  () =>
    safeWebUrl(props.scan.status_url) +
    (status.value.finished && safeWebUrl(props.scan.status_url) ? '/results' : ''),
)
</script>
<template>
  <v-card class="design-scan-card" :data-scan-id="scan.id">
    <div class="design-scan-card-heading">
      <h2>{{ scan.list_name }}</h2>
      <v-chip :color="status.color" size="small">{{ t(badge) }}</v-chip>
    </div>
    <p class="design-muted">
      <template v-if="scan.type">{{ t(scanTypeLabel(scan.type)) }} · </template
      >{{ t('Scan #{id}', { id: scan.id }) }}
    </p>
    <div class="design-scan-progress">
      <span>{{ t('Progress') }}</span
      ><strong v-if="status.progress != null">{{ status.progress }}%</strong>
    </div>
    <v-progress-linear
      :model-value="status.progress || 0"
      :indeterminate="status.active && !status.error && status.progress == null"
      :color="status.color"
      height="8"
      rounded
      :aria-label="t('Scan progress for {list}', { list: scan.list_name })"
    />
    <p class="design-section design-wrap">{{ stateLabel(status.state) }}</p>
    <dl class="design-details">
      <dt>{{ t('Started') }}</dt>
      <dd>{{ dateTime(scan.started_on, locale) }}</dd>
      <dt>{{ t('Runtime') }}</dt>
      <dd>{{ scanDuration(scan) }}</dd>
      <template v-if="scan.finished_on"
        ><dt>{{ t(status.cancelled ? 'Cancelled' : 'Finished') }}</dt>
        <dd>{{ dateTime(scan.finished_on, locale) }}</dd></template
      ><template v-if="scan.last_check"
        ><dt>{{ t('Last checked') }}</dt>
        <dd>{{ dateTime(scan.last_check, locale) }}</dd></template
      >
    </dl>
    <div class="design-actions">
      <v-btn :to="`/domains?open=${scan.list_id}#${scan.list_id}`" variant="outlined">{{
        t('Open list')
      }}</v-btn
      ><v-btn
        v-if="scan.last_report_id && status.finished"
        :to="`/report/${scan.last_report_id}`"
        variant="text"
        >{{ t('Open report') }}</v-btn
      ><v-btn v-if="status.active" color="error" variant="text" @click="$emit('stop')">{{
        t('Cancel scan')
      }}</v-btn>
    </div>
    <details v-if="scan.log?.length" class="design-disclosure">
      <summary>{{ t('Scan history') }}</summary>
      <ol class="design-scan-history">
        <li v-for="(item, index) in scan.log" :key="item.id || index">
          <strong class="design-wrap">{{ stateLabel(item.state) }}</strong
          ><time>{{ dateTime(item.at_when, locale) }}</time>
        </li>
      </ol>
    </details>
    <a
      v-if="statusUrl"
      :href="statusUrl"
      target="_blank"
      rel="noopener noreferrer"
      class="design-small"
      >{{ t('View on Internet.nl API') }} <v-icon icon="$external" size="16"
    /></a>
  </v-card>
</template>
