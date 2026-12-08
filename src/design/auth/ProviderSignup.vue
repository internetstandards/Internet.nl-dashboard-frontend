<template>
  <section>
    <h1>{{ $t('authentication.provider_signup.title') }}</h1>
    <p>{{ $t('authentication.provider_signup.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="provider-signup-email"
        :label="$t('authentication.provider_signup.email')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />
      <FormErrors :errors="response?.errors" />

      <div class="design-actions design-section">
        <v-btn type="submit" :disabled="loading" variant="flat" color="primary">{{
          $t('authentication.provider_signup.submit')
        }}</v-btn>
        <v-btn type="button" to="/account/login" variant="outlined">{{
          $t('authentication.provider_signup.back_to_login')
        }}</v-btn>
      </div>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'

import FormErrors from './FormErrors.vue'
import { providerSignup } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { allauthStore } from '@/allauthStore'

const router = useRouter()
const allauth = allauthStore()

const email = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await providerSignup({ email: email.value })

    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      await router.replace('/domains')
      return
    }

    const pendingPath = pathForPendingFlow(response.value)
    if (pendingPath) {
      await router.replace(pendingPath)
    }
  } finally {
    loading.value = false
  }
}
</script>
