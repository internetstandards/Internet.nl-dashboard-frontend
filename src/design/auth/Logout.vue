<template>
  <section>
    <h1>{{ $t('authentication.logout.title') }}</h1>
    <p>{{ $t('authentication.logout.intro') }}</p>
    <v-btn variant="flat" color="error" :disabled="loading" @click="submit">{{
      $t('authentication.logout.submit')
    }}</v-btn>
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthLogout' })
import { useRouter } from './navigation'
import { ref } from 'vue'

import { allauthStore } from '@/allauthStore'

const loading = ref(false)
const router = useRouter()
const allauth = allauthStore()

async function submit() {
  loading.value = true
  try {
    await allauth.logout()
    await router.replace('/home')
  } finally {
    loading.value = false
  }
}
</script>
