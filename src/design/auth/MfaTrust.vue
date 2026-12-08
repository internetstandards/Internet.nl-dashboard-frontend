<template>
  <section>
    <h1>{{ $t('authentication.mfa_trust.title') }}</h1>
    <p>{{ $t('authentication.mfa_trust.intro') }}</p>

    <div class="design-actions">
      <v-btn variant="outlined" :disabled="loading" @click="submit(false)">{{
        $t('authentication.mfa_trust.dont_trust')
      }}</v-btn>
      <v-btn variant="flat" color="primary" :disabled="loading" @click="submit(true)">{{
        $t('authentication.mfa_trust.trust')
      }}</v-btn>
    </div>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { mfaTrust, Flows } from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'

const route = useRoute()
const router = useRouter()
const allauth = allauthStore()

const loading = ref(false)

onMounted(async () => {
  await allauth.refreshAuth()
  if (allauth.pendingFlow?.id !== Flows.MFA_TRUST) {
    await router.replace('/account/login')
  }
})

async function submit(value) {
  loading.value = true
  try {
    const response = await mfaTrust(value)
    if (response?.status === 200) {
      await allauth.syncDashboardSession()
      const nextPath = route.query.next || '/domains'
      await router.replace(String(nextPath))
    }
  } finally {
    loading.value = false
  }
}
</script>
