<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import http from '@/httpclient'
import { errorMessage } from '../preferences'
const props = defineProps({ report: { type: Object, required: true } })
const emit = defineEmits(['changed'])
const { t } = useI18n()
const notify = inject('designNotify')
const code = ref(props.report.public_share_code || '')
const busy = ref(false)
const error = ref('')
const confirming = ref('')
const shareLink = computed(
  () => new URL(`/shared/report/${props.report.public_report_code}`, window.location.origin).href,
)
watch(
  () => props.report.public_share_code,
  (value) => {
    code.value = value || ''
  },
)
async function change(operation) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const root = `/api/v1/reports/${props.report.id}/share`
    if (operation === 'share') await http.post(root, { public_share_code: code.value })
    if (operation === 'unshare') await http.delete(root)
    if (operation === 'link') await http.put(`${root}/report-code`)
    if (operation === 'code')
      await http.put(`${root}/share-code`, { public_share_code: code.value })
    confirming.value = ''
    emit('changed')
    notify(t('Sharing settings updated.'))
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(shareLink.value)
    notify(t('Report link copied.'))
  } catch {
    error.value = t('Copy the report link from the field above.')
  }
}
</script>
<template>
  <v-card class="design-form-card design-section"
    ><h2>{{ t('Report sharing') }}</h2>
    <v-alert v-if="error" type="error" variant="tonal" role="alert" class="design-section">{{
      error
    }}</v-alert>
    <p>
      {{
        t(
          report.is_publicly_shared
            ? 'Anyone with the link can view this report.'
            : 'This report is private.',
        )
      }}
    </p>
    <div class="design-report-filters">
      <div v-if="report.is_publicly_shared">
        <v-text-field :model-value="shareLink" :label="t('Report link')" readonly />
        <div class="design-actions">
          <v-btn :to="`/shared/report/${report.public_report_code}`" variant="text">{{
            t('Open shared report')
          }}</v-btn
          ><v-btn variant="text" prepend-icon="$copy" @click="copy">{{ t('Copy link') }}</v-btn>
        </div>
      </div>
      <div>
        <v-text-field
          v-model="code"
          :label="t('Access code')"
          maxlength="64"
          :hint="t('Leave empty to share without a code.')"
          persistent-hint
        /><v-btn
          v-if="report.is_publicly_shared"
          variant="outlined"
          :loading="busy"
          @click="change('code')"
          >{{ t('Save access code') }}</v-btn
        >
      </div>
    </div>
    <div class="design-actions design-section">
      <v-btn
        v-if="!report.is_publicly_shared"
        color="primary"
        variant="flat"
        :loading="busy"
        @click="change('share')"
        >{{ t('Share report') }}</v-btn
      ><template v-else
        ><v-btn variant="outlined" :disabled="busy" @click="confirming = 'link'">{{
          t('Change share link')
        }}</v-btn
        ><v-btn color="error" variant="text" :disabled="busy" @click="confirming = 'unshare'">{{
          t('Stop sharing')
        }}</v-btn></template
      >
    </div>
    <v-dialog
      :model-value="!!confirming"
      :persistent="busy"
      aria-labelledby="design-sharing-confirm-title"
      @update:model-value="!$event && (confirming = '')"
      ><v-card
        ><v-card-title id="design-sharing-confirm-title" tag="h2">{{
          t(confirming === 'link' ? 'Change share link?' : 'Stop sharing this report?')
        }}</v-card-title
        ><v-card-text
          ><p>{{ t('Existing links will stop giving access to this report.') }}</p></v-card-text
        ><v-card-actions
          ><v-btn :disabled="busy" variant="text" @click="confirming = ''">{{ t('Cancel') }}</v-btn
          ><v-btn :loading="busy" color="primary" variant="flat" @click="change(confirming)">{{
            t('Confirm')
          }}</v-btn></v-card-actions
        ></v-card
      ></v-dialog
    >
  </v-card>
</template>
