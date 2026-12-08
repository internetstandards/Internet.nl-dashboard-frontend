<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { allauthStore } from '@/allauthStore'
import { dashboardStore } from '@/dashboardStore'
import DesignMenuSettings from './DesignMenuSettings.vue'
const { t } = useI18n()
const route = useRoute()
const auth = allauthStore()
const dashboard = dashboardStore()
const open = ref(false)
const profileName = computed(() => {
  const user = dashboard.user.is_authenticated ? auth.auth?.data?.user : null
  return user?.display || user?.username || user?.email || ''
})
const links = [
  ['Notifications', '/profile/notifications'],
  ['Metrics', '/profile/web_metrics'],
  ['Authentication', '/profile/authentication/email'],
]
watch(
  () => route.path,
  () => {
    open.value = false
  },
)
</script>
<template>
  <v-menu
    v-model="open"
    attach=".design-appbar"
    :close-on-content-click="false"
    location="bottom end"
    :activator-props="{ 'aria-haspopup': 'dialog', 'aria-owns': undefined }"
  >
    <template #activator="{ props }">
      <v-btn
        v-bind="props"
        class="design-profile"
        variant="text"
        prepend-icon="$account"
        append-icon="$chevron"
        :aria-label="t('Profile')"
        >{{ t('Profile') }}</v-btn
      >
    </template>
    <v-card class="design-profile-menu" role="dialog" :aria-label="t('Profile options')">
      <p v-if="profileName" class="design-profile-name">{{ profileName }}</p>
      <nav :aria-label="t('Profile settings')">
        <v-list v-if="dashboard.user.is_authenticated" role="presentation">
          <v-list-item v-for="[title, to] in links" :key="to" :to="to" :title="t(title)" />
        </v-list>
        <v-list v-else role="presentation"
          ><v-list-item
            :to="{ path: '/account/login', query: { next: route.fullPath } }"
            :title="t('Sign in to your account')"
        /></v-list>
      </nav>
      <v-divider />
      <p class="design-profile-options-title">{{ t('Options') }}</p>
      <DesignMenuSettings mobile />
      <template v-if="dashboard.user.is_authenticated"
        ><v-divider /><v-list role="presentation"
          ><v-list-item to="/account/logout" :title="t('Log out')" /></v-list
      ></template>
    </v-card>
  </v-menu>
</template>
