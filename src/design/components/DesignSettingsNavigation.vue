<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const section = computed(() =>
  route.path.includes('/authentication') || route.path.startsWith('/account')
    ? 'authentication'
    : /(?:web|mail)_metrics$/.test(route.path)
      ? 'metrics'
      : 'notifications',
)
const metricTab = computed(() => (route.path.endsWith('mail_metrics') ? 'mail' : 'web'))
const authTab = computed(() =>
  route.path.includes('/2fa') ? '2fa' : route.path.includes('/password') ? 'password' : 'email',
)
</script>
<template>
  <nav class="design-settings-tabs" :aria-label="$t('Account settings')">
    <v-tabs
      :model-value="section"
      color="secondary"
      :aria-label="$t('Settings sections')"
      show-arrows
    >
      <v-tab value="notifications" to="/profile/notifications">{{ $t('Notifications') }}</v-tab>
      <v-tab value="metrics" to="/profile/web_metrics">{{ $t('Metrics') }}</v-tab>
      <v-tab value="authentication" to="/profile/authentication/email">{{
        $t('Authentication')
      }}</v-tab>
    </v-tabs>
    <v-tabs
      v-if="section === 'metrics'"
      :model-value="metricTab"
      color="secondary"
      :aria-label="$t('Metric settings')"
      show-arrows
    >
      <v-tab value="web" to="/profile/web_metrics">{{ $t('Website metrics') }}</v-tab>
      <v-tab value="mail" to="/profile/mail_metrics">{{ $t('Email metrics') }}</v-tab>
    </v-tabs>
    <v-tabs
      v-if="section === 'authentication'"
      :model-value="authTab"
      color="secondary"
      :aria-label="$t('Authentication settings')"
      show-arrows
    >
      <v-tab value="email" to="/profile/authentication/email">{{ $t('Email addresses') }}</v-tab>
      <v-tab value="password" to="/profile/authentication/password/change">{{
        $t('Password')
      }}</v-tab>
      <v-tab value="2fa" to="/profile/authentication/2fa">{{
        $t('Two-factor authentication')
      }}</v-tab>
    </v-tabs>
  </nav>
</template>
