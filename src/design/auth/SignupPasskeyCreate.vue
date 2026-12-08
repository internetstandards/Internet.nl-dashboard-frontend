<template>
  <section>
    <h1>{{ $t('authentication.signup_passkey_create.title') }}</h1>
    <p>{{ $t('authentication.signup_passkey_create.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="signup-passkey-name"
        :label="$t('authentication.signup_passkey_create.name')"
        v-model="name"
        required
      />
      <FormErrors :errors="response?.errors" param="name" />
      <FormErrors :errors="response?.errors" />
      <v-btn class="mt-3" type="submit" variant="flat" color="primary" :disabled="loading">{{
        $t('authentication.signup_passkey_create.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { onMounted, ref } from 'vue'

import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import {
  Flows,
  getWebAuthnCreateOptionsAtSignup,
  signupWebAuthnCredential,
} from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'
import { pathForPendingFlow } from './flows'
import { getCreationOptionsJSON } from '@/allauth/webauthn'

const router = useRouter()
const allauth = allauthStore()
const { t } = useI18n()

const name = ref('')
const response = ref(null)
const loading = ref(false)

onMounted(async () => {
  await allauth.refreshAuth()
  if (allauth.pendingFlow?.id !== Flows.MFA_WEBAUTHN_SIGNUP) {
    await router.replace('/account/signup/passkey')
  }
})

async function submit() {
  loading.value = true
  try {
    const optionsResponse = await getWebAuthnCreateOptionsAtSignup(true)
    if (optionsResponse.status !== 200) {
      response.value = optionsResponse
      const pendingPath = pathForPendingFlow(optionsResponse)
      if (pendingPath) {
        await router.replace(pendingPath)
      }
      return
    }

    if (!window.PublicKeyCredential?.parseCreationOptionsFromJSON) {
      response.value = {
        errors: [
          {
            param: 'passkey',
            message: t('authentication.signup_passkey_create.browser_not_supported'),
          },
        ],
      }
      return
    }
    const optionsJson = getCreationOptionsJSON(optionsResponse.data)
    const options = window.PublicKeyCredential.parseCreationOptionsFromJSON(optionsJson)
    const createdCredential = await navigator.credentials.create({ publicKey: options })
    const credential = createdCredential?.toJSON ? createdCredential.toJSON() : createdCredential
    response.value = await signupWebAuthnCredential(name.value, credential)
    const pendingPath = pathForPendingFlow(response.value)
    if (pendingPath) {
      await router.replace(pendingPath)
      return
    }

    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      await router.replace('/domains')
      return
    }

    if (response.value?.status === 409) {
      await router.replace('/account/signup/passkey')
    }
  } catch (error) {
    response.value = {
      errors: [
        {
          param: 'passkey',
          message: error?.message || t('authentication.signup_passkey_create.failed'),
        },
      ],
    }
  } finally {
    loading.value = false
  }
}
</script>
