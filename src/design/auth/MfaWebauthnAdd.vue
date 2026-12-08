<template>
  <section>
    <h1>{{ $t('authentication.mfa_webauthn_add.title') }}</h1>

    <form @submit.prevent="submit">
      <v-text-field
        id="webauthn-name"
        :label="$t('authentication.mfa_webauthn_add.name')"
        v-model="name"
        required
      />

      <div class="design-section">
        <v-checkbox
          id="webauthn-passwordless"
          v-model="passwordless"
          :label="$t('authentication.mfa_webauthn_add.passwordless')"
        />
      </div>

      <FormErrors :errors="response?.errors" param="name" />
      <FormErrors :errors="response?.errors" />

      <div class="design-actions design-section">
        <v-btn type="submit" variant="flat" color="primary" :disabled="loading">{{
          $t('authentication.mfa_webauthn_add.submit')
        }}</v-btn>
        <v-btn type="button" variant="outlined" :to="mfaBasePath">{{
          $t('authentication.mfa_webauthn_add.back')
        }}</v-btn>
      </div>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import { getWebAuthnCreateOptions, addWebAuthnCredential } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { getCreationOptionsJSON } from '@/allauth/webauthn'

const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const name = ref('')
const passwordless = ref(false)
const response = ref(null)
const loading = ref(false)
const mfaBasePath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)
const recoveryCodesPath = computed(() => `${mfaBasePath.value}/recovery-codes`)
const webauthnListPath = computed(() => `${mfaBasePath.value}/webauthn`)

async function redirectIfPendingFlow(authResponse) {
  const pendingPath = pathForPendingFlow(authResponse)
  if (pendingPath) {
    const next = encodeURIComponent(route.fullPath)
    await router.replace(`${pendingPath}?next=${next}`)
    return true
  }
  return false
}

async function submit() {
  loading.value = true
  try {
    const optionsResponse = await getWebAuthnCreateOptions(passwordless.value)
    if (optionsResponse.status !== 200) {
      response.value = optionsResponse
      if (await redirectIfPendingFlow(optionsResponse)) {
        return
      }
      return
    }

    if (!window.PublicKeyCredential?.parseCreationOptionsFromJSON) {
      response.value = {
        errors: [
          { param: 'passkey', message: t('authentication.mfa_webauthn_add.browser_not_supported') },
        ],
      }
      return
    }
    const optionsJson = getCreationOptionsJSON(optionsResponse.data)
    const options = window.PublicKeyCredential.parseCreationOptionsFromJSON(optionsJson)
    const createdCredential = await navigator.credentials.create({ publicKey: options })
    const credential = createdCredential?.toJSON ? createdCredential.toJSON() : createdCredential
    response.value = await addWebAuthnCredential(name.value, credential)

    if (await redirectIfPendingFlow(response.value)) {
      return
    }

    if (response.value?.status === 200) {
      const destination = response.value.meta?.recovery_codes_generated
        ? recoveryCodesPath.value
        : webauthnListPath.value
      await router.replace(destination)
    }
  } catch (error) {
    response.value = {
      errors: [
        {
          param: 'passkey',
          message: error?.message || t('authentication.mfa_webauthn_add.failed'),
        },
      ],
    }
  } finally {
    loading.value = false
  }
}
</script>
