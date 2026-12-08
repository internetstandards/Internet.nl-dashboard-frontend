<template>
  <section>
    <h1>{{ $t('authentication.login.title') }}</h1>
    <p v-if="isOpenForSignup">
      {{ $t('authentication.login.no_account_yet') }}
      <router-link to="/account/signup">{{ $t('authentication.login.create_one') }}</router-link
      >.
    </p>

    <form @submit.prevent="submit" class="mb-3">
      <v-text-field
        id="login-identifier"
        :label="identifierLabel"
        v-model="identifier"
        :type="identifierInputType"
        required
      />
      <FormErrors :errors="response?.errors" :param="selectedLoginMethod" />
      <div v-if="loginMethods.length > 1" class="mt-2">
        <v-select
          id="login-method"
          v-model="selectedLoginMethod"
          :label="$t('authentication.login.login_method')"
          :items="loginMethods.map((method) => ({ title: methodLabel(method), value: method }))"
        />
      </div>

      <v-text-field
        id="login-password"
        :label="$t('authentication.login.password')"
        v-model="password"
        type="password"
        required
        autocomplete="current-password"
      />
      <FormErrors :errors="response?.errors" param="password" />

      <FormErrors :errors="response?.errors" />

      <div class="design-actions design-section">
        <v-btn type="submit" variant="flat" color="primary" :disabled="loading">{{
          $t('authentication.login.submit')
        }}</v-btn>
        <v-btn type="button" variant="outlined" to="/account/password/reset">{{
          $t('authentication.login.forgot_password')
        }}</v-btn>
        <v-btn
          v-if="loginByCodeEnabled"
          type="button"
          variant="outlined"
          to="/account/login/code"
          >{{ $t('authentication.login.send_login_code') }}</v-btn
        >
        <v-btn
          v-if="allauth.config?.data?.mfa?.passkey_login_enabled"
          type="button"
          variant="outlined"
          :disabled="loadingPasskey"
          @click="submitPasskey"
          >{{ $t('authentication.login.sign_in_with_passkey') }}</v-btn
        >
      </div>
      <v-alert type="error" variant="tonal" v-if="passkeyError" class="mt-3">{{
        passkeyError
      }}</v-alert>
    </form>

    <ProviderButtons callback-url="/account/provider/callback" />
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthLogin' })
import { useRouter } from './navigation'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import ProviderButtons from './ProviderButtons.vue'
import { getWebAuthnRequestOptionsForLogin, login, loginUsingWebAuthn } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { allauthStore } from '@/allauthStore'
import { getRequestOptionsJSON } from '@/allauth/webauthn'

const router = useRouter()
const route = useRoute()
const allauth = allauthStore()
const { t } = useI18n()

const identifier = ref('')
const password = ref('')
const loading = ref(false)
const loadingPasskey = ref(false)
const response = ref(null)
const passkeyError = ref('')

const loginMethods = computed(() => {
  const methods = allauth.config?.data?.account?.login_methods
  return Array.isArray(methods) && methods.length ? methods : ['email']
})

const selectedLoginMethod = ref('email')
const preferredLoginMethod = computed(() => allauth.config?.data?.account?.authentication_method)

watch(
  [loginMethods, preferredLoginMethod],
  ([methods]) => {
    if (methods.includes(preferredLoginMethod.value)) {
      selectedLoginMethod.value = preferredLoginMethod.value
      return
    }
    if (!methods.includes(selectedLoginMethod.value)) {
      selectedLoginMethod.value = methods[0]
    }
  },
  { immediate: true },
)

const identifierLabel = computed(() => methodLabel(selectedLoginMethod.value))
const identifierInputType = computed(() => {
  if (selectedLoginMethod.value === 'email') {
    return 'email'
  }
  if (selectedLoginMethod.value === 'phone') {
    return 'tel'
  }
  return 'text'
})

const loginByCodeEnabled = computed(() =>
  Boolean(allauth.config?.data?.account?.login_by_code_enabled),
)
const isOpenForSignup = computed(() => allauth.config?.data?.account?.is_open_for_signup !== false)

function methodLabel(method) {
  if (method === 'username') {
    return t('authentication.login.methods.username')
  }
  if (method === 'phone') {
    return t('authentication.login.methods.phone')
  }
  return t('authentication.login.methods.email')
}

async function submit() {
  loading.value = true
  try {
    response.value = await login({
      [selectedLoginMethod.value]: identifier.value,
      password: password.value,
    })
    const pendingPath = pathForPendingFlow(response.value)

    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      const nextPath = route.query.next || '/domains'
      await router.replace(String(nextPath))
      return
    }

    if (pendingPath) {
      await router.replace(pendingPath)
      return
    }
  } finally {
    loading.value = false
  }
}

async function submitPasskey() {
  loadingPasskey.value = true
  passkeyError.value = ''

  try {
    if (!window.PublicKeyCredential?.parseRequestOptionsFromJSON || !navigator.credentials?.get) {
      passkeyError.value = t('authentication.login.browser_not_supported')
      return
    }

    const optionsResponse = await getWebAuthnRequestOptionsForLogin()
    if (optionsResponse?.status !== 200) {
      const pendingPath = pathForPendingFlow(optionsResponse)
      if (pendingPath) {
        await router.replace(pendingPath)
        return
      }
      passkeyError.value = t('authentication.login.passkey_unavailable')
      return
    }
    const optionsJson = getRequestOptionsJSON(optionsResponse.data)
    const options = window.PublicKeyCredential.parseRequestOptionsFromJSON(optionsJson)
    const rawCredential = await navigator.credentials.get({ publicKey: options })
    const credential = rawCredential?.toJSON ? rawCredential.toJSON() : rawCredential

    response.value = await loginUsingWebAuthn(credential)
    const pendingPath = pathForPendingFlow(response.value)

    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      const nextPath = route.query.next || '/domains'
      await router.replace(String(nextPath))
      return
    }

    if (pendingPath) {
      await router.replace(pendingPath)
    }
  } catch (error) {
    passkeyError.value = error?.message || t('authentication.login.passkey_failed')
  } finally {
    loadingPasskey.value = false
  }
}
</script>
