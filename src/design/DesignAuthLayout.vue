<script setup>
import { computed, onErrorCaptured, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { allauthStore } from '@/allauthStore'
import DesignSettingsNavigation from './components/DesignSettingsNavigation.vue'
import { pathForFlow } from './auth/flows'
const auth = allauthStore()
const route = useRoute()
const failure = ref('')
const lostMfaSession = computed(
  () =>
    route.path.startsWith('/account/authenticate/') &&
    auth.auth?.status === 401 &&
    !auth.isAuthenticated &&
    !auth.pendingFlow,
)
const alternatives = computed(() => {
  const flow = auth.pendingFlow
  return (flow?.types || [])
    .map((type) => ({ type, path: pathForFlow(flow, type) }))
    .filter((item) => item.path && item.path !== route.path)
})
onErrorCaptured(() => {
  failure.value = 'Unable to complete this request. Check your connection and try again.'
  return false
})
watch(
  () => route.fullPath,
  () => {
    failure.value = ''
  },
)
</script>
<template>
  <div class="design-auth-layout" :class="{ 'design-auth-layout--private': auth.isAuthenticated }">
    <DesignSettingsNavigation v-if="auth.isAuthenticated" />
    <v-card class="design-auth-card design-form-card">
      <h1 v-if="lostMfaSession">{{ $t('Sign in again') }}</h1>
      <v-alert v-if="lostMfaSession" type="warning" variant="tonal" role="alert"
        >{{ $t('Your sign-in session expired or was reset. Start sign-in again.') }}
        <router-link
          :to="{
            path: '/account/login',
            query: { next: route.query.next || '/domains' },
          }"
          >{{ $t('Sign in again') }}</router-link
        ></v-alert
      >
      <v-alert v-if="failure" type="error" variant="tonal" role="alert">{{ $t(failure) }}</v-alert>
      <v-alert v-if="route.query.signup === 'closed'" type="info" variant="tonal"
        >{{ $t('Account registration is closed. You can request access to the dashboard.') }}
        <router-link to="/signup">{{ $t('Request access') }}</router-link></v-alert
      >
      <router-view v-if="!lostMfaSession" v-slot="{ Component }"
        ><component :is="Component" :key="route.path"
      /></router-view>
      <nav
        v-if="alternatives.length"
        class="design-actions design-section"
        :aria-label="$t('Other authentication methods')"
      >
        <v-btn
          v-for="item in alternatives"
          :key="item.type"
          :to="{ path: item.path, query: route.query }"
          variant="outlined"
          >{{
            $t(
              {
                totp: 'Authenticator app',
                recovery_codes: 'Use a recovery code',
                webauthn: 'Use a security key',
              }[item.type] || item.type,
            )
          }}</v-btn
        >
      </nav>
    </v-card>
  </div>
</template>
