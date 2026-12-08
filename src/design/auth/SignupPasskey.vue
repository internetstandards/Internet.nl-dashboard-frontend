<template>
  <section>
    <h1>{{ $t('authentication.signup_passkey.title') }}</h1>
    <p>
      {{ $t('authentication.signup_passkey.already_have_account') }}
      <router-link to="/account/login">{{ $t('authentication.signup_passkey.login') }}</router-link
      >.
    </p>

    <form @submit.prevent="submit">
      <template v-if="usernameEnabled">
        <v-text-field
          id="signup-passkey-username"
          :label="$t('authentication.signup_passkey.username')"
          v-model="username"
          type="text"
          required
        />
        <FormErrors :errors="response?.errors" param="username" />
      </template>

      <v-text-field
        id="signup-passkey-email"
        :label="$t('authentication.signup_passkey.email')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />
      <FormErrors :errors="response?.errors" />
      <div class="design-actions design-section">
        <v-btn type="submit" variant="flat" color="primary" :disabled="loading">{{
          $t('authentication.signup_passkey.submit')
        }}</v-btn>
        <v-btn type="button" variant="outlined" to="/account/signup">{{
          $t('authentication.signup_passkey.use_password_signup')
        }}</v-btn>
      </div>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref } from 'vue'

import FormErrors from './FormErrors.vue'
import { signUpByPasskey } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { allauthStore } from '@/allauthStore'

const router = useRouter()
const allauth = allauthStore()
const username = ref('')
const email = ref('')
const response = ref(null)
const loading = ref(false)
const usernameEnabled = computed(() => {
  const methods = allauth.config?.data?.account?.login_methods
  if (Array.isArray(methods) && methods.includes('username')) {
    return true
  }
  return allauth.config?.data?.account?.authentication_method === 'username'
})

async function submit() {
  loading.value = true
  try {
    const payload = { email: email.value }
    if (usernameEnabled.value) {
      payload.username = username.value
    }
    response.value = await signUpByPasskey(payload)
    const pendingPath = pathForPendingFlow(response.value)
    if (pendingPath) {
      await router.replace(pendingPath)
    }
  } finally {
    loading.value = false
  }
}
</script>
