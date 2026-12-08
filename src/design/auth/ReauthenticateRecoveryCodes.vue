<template>
  <section>
    <h1>{{ $t('authentication.reauthenticate_recovery_codes.title') }}</h1>
    <p>{{ $t('authentication.reauthenticate_recovery_codes.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="reauth-recovery-code"
        :label="$t('authentication.reauthenticate_recovery_codes.code')"
        v-model="code"
        required
        autocomplete="one-time-code"
      />
      <FormErrors :errors="response?.errors" param="code" />
      <FormErrors :errors="response?.errors" />
      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.reauthenticate_recovery_codes.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { mfaReauthenticate } from '@/allauth/lib/allauth'

const route = useRoute()
const router = useRouter()

const code = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await mfaReauthenticate(code.value)
    if (response.value?.status === 200) {
      const nextPath = route.query.next || '/account'
      await router.replace(String(nextPath))
    }
  } finally {
    loading.value = false
  }
}
</script>
