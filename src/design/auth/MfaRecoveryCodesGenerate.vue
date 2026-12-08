<template>
  <section>
    <h1>{{ $t('authentication.mfa_recovery_codes_generate.title') }}</h1>

    <p>
      {{ $t('authentication.mfa_recovery_codes_generate.intro') }}
      <span v-if="hasCodes">
        {{ $t('authentication.mfa_recovery_codes_generate.invalidates_current') }}</span
      >
    </p>

    <FormErrors :errors="response?.errors" />

    <div class="design-actions">
      <v-btn variant="flat" color="error" :disabled="loading" @click="submit">{{
        $t('authentication.mfa_recovery_codes_generate.submit')
      }}</v-btn>
      <v-btn variant="outlined" :to="mfaOverviewPath">{{
        $t('authentication.mfa_recovery_codes_generate.back')
      }}</v-btn>
    </div>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { AuthenticatorType, generateRecoveryCodes, getAuthenticators } from '@/allauth/lib/allauth'

const router = useRouter()
const route = useRoute()
const loading = ref(false)
const response = ref(null)
const authenticators = ref([])
const recoveryCodesPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa/recovery-codes'
    : '/profile/authentication/2fa/recovery-codes',
)
const mfaOverviewPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)

onMounted(async () => {
  const authenticatorsResponse = await getAuthenticators()
  if (authenticatorsResponse.status === 200) {
    authenticators.value = authenticatorsResponse.data
  }
})

const hasCodes = computed(() => {
  const recoveryCodes = authenticators.value.find(
    (entry) => entry.type === AuthenticatorType.RECOVERY_CODES,
  )
  return recoveryCodes?.unused_code_count > 0
})

async function submit() {
  loading.value = true
  try {
    response.value = await generateRecoveryCodes()
    if (response.value?.status === 200) {
      await router.replace(recoveryCodesPath.value)
    }
  } finally {
    loading.value = false
  }
}
</script>
