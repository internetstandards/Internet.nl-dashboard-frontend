<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DesignSettingsNavigation from './components/DesignSettingsNavigation.vue'
import DesignNotifications from './components/DesignNotifications.vue'
import DesignMetricPreferences from './components/DesignMetricPreferences.vue'
const route = useRoute()
const type = computed(() =>
  route.params.section === 'mail_metrics'
    ? 'mail'
    : route.params.section === 'web_metrics'
      ? 'web'
      : null,
)
</script>
<template>
  <div>
    <h1>{{ $t('Account settings') }}</h1>
    <DesignSettingsNavigation /><DesignMetricPreferences
      v-if="type"
      :key="type"
      :type="type"
    /><DesignNotifications v-else />
  </div>
</template>
