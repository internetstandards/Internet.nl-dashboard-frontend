<template>
  <section>
    <h1>{{ $t('authentication.reauthenticate_webauthn.title') }}</h1>
    <p>{{ $t('authentication.reauthenticate_webauthn.intro') }}</p>
    <v-alert type="error" variant="tonal" v-if="errorMessage">{{ errorMessage }}</v-alert>
    <v-btn variant="flat" color="primary" :disabled="loading" @click="submit">{{
      $t('authentication.reauthenticate_webauthn.submit')
    }}</v-btn>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  getWebAuthnRequestOptionsForReauthentication,
  reauthenticateUsingWebAuthn,
} from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { getRequestOptionsJSON } from '@/allauth/webauthn'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const loading = ref(false)
const errorMessage = ref('')

async function submit() {
  loading.value = true
  try {
    if (!window.PublicKeyCredential?.parseRequestOptionsFromJSON) {
      errorMessage.value = t('authentication.reauthenticate_webauthn.browser_not_supported')
      return
    }
    const optionsResponse = await getWebAuthnRequestOptionsForReauthentication()
    if (optionsResponse?.status !== 200) {
      const pendingPath = pathForPendingFlow(optionsResponse)
      if (pendingPath) {
        const next = encodeURIComponent(route.fullPath)
        await router.replace(`${pendingPath}?next=${next}`)
        return
      }
      errorMessage.value = t('authentication.reauthenticate_webauthn.unavailable')
      return
    }
    const optionsJson = getRequestOptionsJSON(optionsResponse.data)
    const options = window.PublicKeyCredential.parseRequestOptionsFromJSON(optionsJson)
    const receivedCredential = await navigator.credentials.get({ publicKey: options })
    const credential = receivedCredential?.toJSON ? receivedCredential.toJSON() : receivedCredential
    const response = await reauthenticateUsingWebAuthn(credential)
    if (response?.status === 200) {
      const nextPath = route.query.next || '/account'
      await router.replace(String(nextPath))
    }
  } catch (error) {
    errorMessage.value = error?.message || t('authentication.reauthenticate_webauthn.failed')
  } finally {
    loading.value = false
  }
}
</script>
