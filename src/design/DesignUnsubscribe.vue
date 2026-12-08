<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import http from '@/httpclient'
const route = useRoute()
const feed = ref(String(route.query.feed || '')),
  code = ref(String(route.query.unsubscribe_code || ''))
const busy = ref(false),
  success = ref(false),
  failed = ref(false)
async function submit() {
  if (busy.value || !feed.value || !code.value) return
  busy.value = true
  failed.value = false
  try {
    const response = await http.post('/api/v1/mail/unsubscriptions', {
      feed: feed.value,
      unsubscribe_code: code.value,
    })
    success.value = response.status === 204
    failed.value = !success.value
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="design-auth-layout">
    <v-card class="design-form-card"
      ><h1>{{ $t('mail.unsubscribe.title') }}</h1>
      <v-alert v-if="success" type="success" variant="tonal" role="status">{{
        $t('mail.unsubscribe.success')
      }}</v-alert>
      <form v-else @submit.prevent="submit">
        <p>{{ $t('mail.unsubscribe.intro') }}</p>
        <v-alert v-if="failed" type="error" variant="tonal" role="alert">{{
          $t('mail.unsubscribe.error')
        }}</v-alert
        ><v-text-field
          v-model="feed"
          :label="$t('mail.unsubscribe.label_feed')"
          maxlength="120"
          required
          :disabled="busy"
        /><v-text-field
          v-model="code"
          :label="$t('mail.unsubscribe.label_unsubscribe_code')"
          maxlength="128"
          required
          :disabled="busy"
        /><v-btn type="submit" color="primary" :loading="busy" :disabled="!feed || !code">{{
          $t('mail.unsubscribe.perform_unsubscribe')
        }}</v-btn>
      </form></v-card
    >
  </div>
</template>
