<template>
  <section>
    <h1>{{ $t('authentication.password_reset_confirm.title') }}</h1>
    <p>{{ $t('authentication.password_reset_confirm.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="password-reset-code"
        :label="$t('authentication.password_reset_confirm.code')"
        v-model="code"
        required
        autocomplete="one-time-code"
      />
      <FormErrors :errors="response?.errors" param="key" />
      <FormErrors :errors="response?.errors" />

      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.password_reset_confirm.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'

import FormErrors from './FormErrors.vue'
import { getPasswordReset } from '@/allauth/lib/allauth'

const router = useRouter()

const code = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await getPasswordReset(code.value)
    if (response.value?.status === 200) {
      await router.replace({
        path: '/account/password/reset/complete',
        query: { key: code.value },
      })
    }
    if (response.value?.status === 409) {
      await router.replace('/account/password/reset')
    }
  } finally {
    loading.value = false
  }
}
</script>
