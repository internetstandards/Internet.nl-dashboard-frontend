<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { allauthStore } from '@/allauthStore'
import { redirectToProvider, AuthProcess } from '@/allauth/lib/allauth'
import { designPath } from './navigation'
const props = defineProps({
  callbackUrl: { type: String, default: '/account/provider/callback' },
  process: { type: String, default: AuthProcess.LOGIN },
})
const route = useRoute()
const auth = allauthStore()
const providers = computed(() => auth.config?.data?.socialaccount?.providers || [])
function start(id) {
  const query = route.query.next ? `?next=${encodeURIComponent(designPath(route.query.next))}` : ''
  redirectToProvider(id, props.callbackUrl + query, props.process)
}
</script>
<template>
  <section v-if="providers.length" class="design-section">
    <h2>{{ $t('authentication.provider_buttons.title') }}</h2>
    <div class="design-actions">
      <v-btn
        v-for="provider in providers"
        :key="provider.id"
        variant="outlined"
        @click="start(provider.id)"
        >{{ provider.name }}</v-btn
      >
    </div>
  </section>
</template>
