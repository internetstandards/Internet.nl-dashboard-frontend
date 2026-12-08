<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import http from '@/httpclient'
import { useAccountQuery } from '../workspaceQueries'
import { errorMessage } from '../preferences'
import DesignQueryState from './DesignQueryState.vue'
const { t } = useI18n()
const query = useAccountQuery('notification-settings', '/api/v1/settings/user')
const { isPending, error, refetch } = query
const draft = ref(null),
  form = ref(null),
  busy = ref(false),
  failure = ref(''),
  saved = ref(false)
watch(
  query.data,
  (value) => {
    if (value) draft.value = { ...value }
  },
  { immediate: true },
)
async function save() {
  if (busy.value || !(await form.value.validate()).valid) return
  busy.value = true
  failure.value = ''
  saved.value = false
  try {
    const {
      first_name,
      last_name,
      mail_preferred_mail_address,
      mail_preferred_language,
      mail_send_mail_after_scan_finished,
    } = draft.value
    await http.post('/api/v1/settings/user', {
      first_name,
      last_name,
      mail_preferred_mail_address,
      mail_preferred_language,
      mail_send_mail_after_scan_finished,
    })
    await refetch()
    saved.value = true
  } catch (error) {
    failure.value = errorMessage(error)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <v-card class="design-form-card design-settings-card"
    ><h2>{{ t('Notifications') }}</h2>
    <DesignQueryState :loading="isPending" :error="error" @retry="refetch()" /><v-alert
      v-if="failure"
      type="error"
      variant="tonal"
      role="alert"
      >{{ failure }}</v-alert
    ><v-alert v-if="saved" type="success" variant="tonal" role="status">{{
      t('Notification settings saved.')
    }}</v-alert>
    <v-form v-if="draft" ref="form" :disabled="busy" @submit.prevent="save"
      ><v-switch
        v-model="draft.mail_send_mail_after_scan_finished"
        :label="t('account.notifications.mail_send_mail_after_scan_finished')"
      />
      <v-text-field
        v-model="draft.mail_preferred_mail_address"
        :label="t('account.notifications.mail_preferred_mail_address')"
        type="email"
        autocomplete="email"
      />
      <div class="design-fields-grid">
        <v-text-field
          v-model="draft.first_name"
          :label="t('account.notifications.first_name')"
          autocomplete="given-name"
          maxlength="120"
        /><v-text-field
          v-model="draft.last_name"
          :label="t('account.notifications.last_name')"
          autocomplete="family-name"
          maxlength="120"
        />
      </div>
      <v-select
        v-model="draft.mail_preferred_language"
        :label="t('account.notifications.mail_preferred_language')"
        :items="[
          { title: 'English', value: 'en' },
          { title: 'Nederlands', value: 'nl' },
        ]"
        :rules="[
          (value) =>
            ['en', 'nl'].includes(value) ||
            t('account.notifications.mail_preferred_language_required'),
        ]"
        required
      />
      <v-btn type="submit" color="primary" :loading="busy">{{ t('Save settings') }}</v-btn></v-form
    >
  </v-card>
</template>
