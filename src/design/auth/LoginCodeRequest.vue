<template>
  <section>
    <h1>{{ $t('authentication.login_code_request.title') }}</h1>
    <p>{{ $t('authentication.login_code_request.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="request-login-code-email"
        :label="$t('authentication.login_code_request.email')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />
      <FormErrors :errors="response?.errors" />

      <div class="design-actions design-section">
        <v-btn type="submit" :disabled="loading" variant="flat" color="primary">{{
          $t('authentication.login_code_request.submit')
        }}</v-btn>
        <v-btn type="button" to="/account/login" variant="outlined">{{
          $t('authentication.login_code_request.back_to_login')
        }}</v-btn>
      </div>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'

import FormErrors from './FormErrors.vue'
import { requestLoginCode } from '@/allauth/lib/allauth'

const router = useRouter()

const email = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await requestLoginCode(email.value)
    if (response.value?.status === 401) {
      await router.replace('/account/login/code/confirm')
    }
  } finally {
    loading.value = false
  }
}
</script>
