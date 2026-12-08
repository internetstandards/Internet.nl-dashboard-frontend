<template>
  <section>
    <h1>{{ $t('authentication.signup.title') }}</h1>
    <p>
      {{ $t('authentication.signup.already_have_account') }}
      <router-link to="/account/login">{{ $t('authentication.signup.login') }}</router-link
      >.
    </p>

    <form @submit.prevent="submit" class="mb-3">
      <template v-if="usernameEnabled">
        <v-text-field
          id="signup-username"
          :label="$t('authentication.signup.username')"
          v-model="username"
          type="text"
          required
        />
        <FormErrors :errors="response?.errors" param="username" />
      </template>

      <v-text-field
        id="signup-email"
        :label="$t('authentication.signup.email')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />

      <v-text-field
        id="signup-password"
        :label="$t('authentication.signup.password')"
        v-model="password1"
        type="password"
        autocomplete="new-password"
        required
      />
      <FormErrors :errors="response?.errors" param="password" />

      <v-text-field
        id="signup-password-2"
        :label="$t('authentication.signup.password_again')"
        v-model="password2"
        type="password"
        required
        autocomplete="current-password"
      />
      <FormErrors :errors="password2Errors" param="password2" />

      <FormErrors :errors="nonFieldErrors" />

      <div class="design-actions design-section">
        <v-btn type="submit" variant="flat" color="primary" :disabled="loading">{{
          $t('authentication.signup.submit')
        }}</v-btn>
        <v-btn type="button" variant="outlined" to="/account/signup/passkey">{{
          $t('authentication.signup.passkey_signup')
        }}</v-btn>
      </div>
    </form>

    <ProviderButtons callback-url="/account/provider/callback" />
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthSignup' })
import { useRouter } from './navigation'
import { computed, ref } from 'vue'

import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import ProviderButtons from './ProviderButtons.vue'
import { signUp } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { allauthStore } from '@/allauthStore'

const router = useRouter()
const allauth = allauthStore()
const { t } = useI18n()

const username = ref('')
const email = ref('')
const password1 = ref('')
const password2 = ref('')
const password2Errors = ref([])
const response = ref(null)
const loading = ref(false)
const fieldErrorParams = new Set(['username', 'email', 'password', 'password2'])
const nonFieldErrors = computed(() =>
  (response.value?.errors || []).filter((error) => !fieldErrorParams.has(error?.param)),
)
const usernameEnabled = computed(() => {
  const methods = allauth.config?.data?.account?.login_methods
  if (Array.isArray(methods) && methods.includes('username')) {
    return true
  }
  return allauth.config?.data?.account?.authentication_method === 'username'
})

async function submit() {
  if (password1.value !== password2.value) {
    password2Errors.value = [
      { param: 'password2', message: t('authentication.signup.password_mismatch') },
    ]
    return
  }

  password2Errors.value = []
  loading.value = true
  try {
    const payload = {
      email: email.value,
      password: password1.value,
    }
    if (usernameEnabled.value) {
      payload.username = username.value
    }
    response.value = await signUp(payload)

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
