<template>
  <section v-if="error">
    <h1>{{ $t('authentication.provider_callback.title') }}</h1>
    <p>{{ $t('authentication.provider_callback.intro') }}</p>
    <v-btn variant="outlined" :to="targetPath">{{
      $t('authentication.provider_callback.continue')
    }}</v-btn>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { allauthStore } from '@/allauthStore'
import { designPath } from './navigation'

const route = useRoute()
const router = useRouter()
const allauth = allauthStore()

const error = computed(() => route.query.error)

const targetPath = computed(() => {
  if (allauth.isAuthenticated) {
    return designPath(route.query.next)
  }
  return designPath(allauth.pendingFlowPath || '/account/login')
})

onMounted(async () => {
  await allauth.refreshAuth()
  if (!error.value) {
    await router.replace(targetPath.value)
  }
})
</script>
