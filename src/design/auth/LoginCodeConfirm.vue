<template>
  <section>
    <h1>{{ $t('authentication.login_code_confirm.title') }}</h1>
    <p>{{ $t('authentication.login_code_confirm.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="confirm-login-code"
        :label="$t('authentication.login_code_confirm.code')"
        v-model="code"
        required
        autocomplete="one-time-code"
      />
      <FormErrors :errors="response?.errors" param="code" />
      <FormErrors :errors="response?.errors" />

      <div class="design-actions design-section">
        <v-btn type="submit" :disabled="loading" variant="flat" color="primary">{{
          $t('authentication.login_code_confirm.submit')
        }}</v-btn>
        <v-btn type="button" to="/account/login" variant="outlined">{{
          $t('authentication.login_code_confirm.back_to_login')
        }}</v-btn>
      </div>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { confirmLoginCode } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'
import { allauthStore } from '@/allauthStore'

const router = useRouter()
const route = useRoute()
const allauth = allauthStore()

const code = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await confirmLoginCode(code.value)

    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      const nextPath = route.query.next || '/domains'
      await router.replace(String(nextPath))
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
