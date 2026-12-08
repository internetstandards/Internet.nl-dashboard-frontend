<template>
  <section>
    <h1>{{ $t('authentication.password_reset_request.title') }}</h1>
    <p>
      {{ $t('authentication.password_reset_request.remember_password') }}
      <router-link to="/account/login">{{
        $t('authentication.password_reset_request.back_to_login')
      }}</router-link
      >.
    </p>

    <div v-if="response?.status === 200" class="design-success" role="status">
      {{ $t('authentication.password_reset_request.success') }}
    </div>

    <form v-else @submit.prevent="submit">
      <v-text-field
        id="password-reset-email"
        :label="$t('authentication.password_reset_request.email')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />
      <FormErrors :errors="response?.errors" />

      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.password_reset_request.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'

import FormErrors from './FormErrors.vue'
import { requestPasswordReset } from '@/allauth/lib/allauth'

const router = useRouter()
const email = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await requestPasswordReset(email.value)
    if (response.value?.status === 401) {
      await router.replace('/account/password/reset/confirm')
    }
  } finally {
    loading.value = false
  }
}
</script>
