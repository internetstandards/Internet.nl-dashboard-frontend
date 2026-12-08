<template>
  <section>
    <h1>{{ $t('authentication.password_reset_by_key.title') }}</h1>
    <p>{{ $t('authentication.password_reset_by_key.validating') }}</p>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const router = useRouter()

onMounted(async () => {
  await router.replace({
    path: '/account/password/reset/complete',
    query: { key: String(route.params.key || '') },
  })
})
</script>
