<template>
  <section>
    <h1>{{ $t('authentication.verify_email_gate.title') }}</h1>

    <template v-if="emailVerificationByCodeEnabled">
      <p>{{ $t('authentication.verify_email_gate.intro') }}</p>
      <form @submit.prevent="submitByCode">
        <v-text-field
          id="verify-email-code"
          :label="$t('authentication.verify_email_gate.code')"
          v-model="code"
          required
          autocomplete="one-time-code"
        />
        <FormErrors :errors="verificationErrors" param="key" />
        <FormErrors :errors="verificationErrors" />
        <v-btn type="submit" class="mt-3" variant="flat" color="primary" :disabled="loading">{{
          $t('authentication.verify_email_gate.submit')
        }}</v-btn>
      </form>
    </template>

    <template v-else>
      <p>{{ $t('authentication.verify_email_gate.mailbox_intro') }}</p>
    </template>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { verifyEmail } from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'

const route = useRoute()
const router = useRouter()
const allauth = allauthStore()

const loading = ref(false)
const code = ref('')
const response = ref(null)

const verificationErrors = computed(() => {
  if (response.value?.errors?.length) {
    return response.value.errors
  }

  if (response.value?.status === 409) {
    return [{ code: 'incorrect_code', param: 'key' }]
  }

  return []
})

const emailVerificationByCodeEnabled = computed(() =>
  Boolean(allauth.config?.data?.account?.email_verification_by_code_enabled),
)
const successPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/email'
    : '/profile/authentication/email',
)

async function submitByCode() {
  loading.value = true
  try {
    response.value = await verifyEmail(code.value)
    if ([200, 401].includes(response.value?.status)) {
      await allauth.syncDashboardSession()
      await router.replace(successPath.value)
    }
  } finally {
    loading.value = false
  }
}
</script>
