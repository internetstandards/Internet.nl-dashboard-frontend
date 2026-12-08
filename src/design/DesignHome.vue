<script setup>
import { dashboardStore } from '@/dashboardStore'
import DesignReports from './DesignReports.vue'
const dashboard = dashboardStore()
const features = [
  ['domains', '$folder'],
  ['scan', '$search'],
  ['report', '$report'],
]
</script>
<template>
  <div>
    <div class="design-home-intro">
      <h1>{{ $t('Internet standards dashboard') }}</h1>
      <div v-html="$t('home.page.introduction')" />
    </div>
    <div class="design-feature-grid design-section">
      <v-card v-for="[feature, icon] in features" :key="feature" class="design-form-card"
        ><v-icon :icon="icon" size="32" color="secondary" aria-hidden="true" />
        <h2>{{ $t(`home.short-feature-overview.${feature}`) }}</h2>
        <p>{{ $t(`home.short-feature-overview.${feature}_text_1`) }}</p>
        <p class="design-muted">
          {{ $t(`home.short-feature-overview.${feature}_text_2`) }}
        </p></v-card
      >
    </div>
    <div class="design-actions design-section design-home-actions">
      <v-btn to="/tour" color="primary" variant="flat">{{ $t('home.page.learn') }}</v-btn
      ><v-btn v-if="dashboard.user.is_authenticated" to="/domains" color="primary">{{
        $t('Domains')
      }}</v-btn
      ><template v-else
        ><v-btn
          v-if="dashboard.config.show?.signup_form"
          to="/signup"
          color="primary"
          variant="flat"
          >{{ $t('Request access') }}</v-btn
        ><v-btn to="/account/login" color="primary" variant="flat">{{
          $t('Sign in')
        }}</v-btn></template
      >
    </div>
    <DesignReports embedded public-only />
  </div>
</template>
