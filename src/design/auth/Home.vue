<template>
  <section>
    <h1>{{ $t('authentication.home.title') }}</h1>
    <p v-if="!dashboard.user.is_authenticated">{{ $t('authentication.home.logged_out') }}</p>
    <p v-else>
      {{ $t('authentication.home.signed_in_as') }} <strong>{{ dashboard.user.account_name }}</strong
      >.
    </p>
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthHome' })
import { dashboardStore } from '@/dashboardStore'

const dashboard = dashboardStore()
</script>
