<template>
  <section>
    <h1>{{ $t('authentication.authenticate_recovery_codes.title') }}</h1>
    <p>{{ $t('authentication.authenticate_recovery_codes.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="auth-recovery-code"
        :label="$t('authentication.authenticate_recovery_codes.code')"
        v-model="code"
        required
        autocomplete="one-time-code"
      />
      <FormErrors :errors="response?.errors" param="code" />
      <FormErrors :errors="nonFieldErrors" />
      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.authenticate_recovery_codes.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { mfaAuthenticate, Flows } from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'

const allauth = allauthStore()
const route = useRoute()
const router = useRouter()

const code = ref('')
const response = ref(null)
const loading = ref(false)
const nonFieldErrors = computed(() =>
  (response.value?.errors || []).filter((error) => error?.param !== 'code'),
)

onMounted(async () => {
  await allauth.refreshAuth()
  if (allauth.pendingFlow?.id !== Flows.MFA_AUTHENTICATE) {
    await router.replace('/account/login')
  }
})

async function submit() {
  loading.value = true
  try {
    response.value = await mfaAuthenticate(code.value)
    if (response.value?.status === 200) {
      await allauth.syncDashboardSession()
      const nextPath = route.query.next || '/domains'
      await router.replace(String(nextPath))
    }
  } finally {
    loading.value = false
  }
}
</script>
