<template>
  <section>
    <h1>{{ $t('authentication.mfa_deactivate_totp.title') }}</h1>
    <p>{{ $t('authentication.mfa_deactivate_totp.intro') }}</p>
    <v-btn variant="flat" color="error" :disabled="loading" @click="submit">{{
      $t('authentication.mfa_deactivate_totp.submit')
    }}</v-btn>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { deactivateTOTPAuthenticator } from '@/allauth/lib/allauth'

const router = useRouter()
const route = useRoute()
const loading = ref(false)
const mfaOverviewPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)

async function submit() {
  loading.value = true
  try {
    const response = await deactivateTOTPAuthenticator()
    if (response?.status === 200) {
      await router.replace(mfaOverviewPath.value)
    }
  } finally {
    loading.value = false
  }
}
</script>
