<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { dashboardStore } from '@/dashboardStore'
const props = defineProps({ access: { type: String, default: 'public' } })
const dashboard = dashboardStore()
const route = useRoute()
const { t } = useI18n()
const allowed = computed(
  () =>
    props.access === 'public' ||
    (dashboard.user.is_authenticated && (props.access !== 'admin' || dashboard.user.is_superuser)),
)
</script>
<template>
  <slot v-if="allowed" />
  <div v-else>
    <h1>{{ t(access === 'admin' ? 'Administration' : 'Sign in') }}</h1>
    <v-alert type="info" variant="tonal">
      {{
        t(
          dashboard.user.is_authenticated
            ? 'Administrator access is required to view this page.'
            : 'Sign in to view this page.',
        )
      }}
      <template v-if="!dashboard.user.is_authenticated" #append>
        <v-btn :to="{ path: '/account/login', query: { next: route.fullPath } }" variant="text">{{
          t('Sign in')
        }}</v-btn>
      </template>
    </v-alert>
  </div>
</template>
