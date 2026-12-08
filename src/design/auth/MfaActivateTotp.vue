<template>
  <section>
    <h1>{{ $t('authentication.mfa_activate_totp.title') }}</h1>

    <template v-if="totp?.status === 200">
      <p>{{ $t('authentication.mfa_activate_totp.already_active') }}</p>
      <v-btn variant="outlined" :to="mfaOverviewPath">{{
        $t('authentication.mfa_activate_totp.back')
      }}</v-btn>
    </template>

    <template v-else>
      <div v-if="totpUrl" class="mb-3 text-center">
        <p class="mb-2">{{ $t('authentication.mfa_activate_totp.scan_qr') }}</p>
        <div role="img" :aria-label="$t('authentication.mfa_activate_totp.scan_qr')">
          <qrcode-vue :value="totpUrl" :size="220" level="M" render-as="svg" aria-hidden="true" />
        </div>
      </div>

      <v-text-field
        id="totp-secret"
        :label="$t('authentication.mfa_activate_totp.secret')"
        :value="totpSecret"
        disabled
      />
      <small class="design-muted">{{ $t('authentication.mfa_activate_totp.secret_help') }}</small>

      <form class="mt-3" @submit.prevent="submit">
        <v-text-field
          id="totp-code"
          :label="$t('authentication.mfa_activate_totp.code')"
          v-model="code"
          required
          autocomplete="one-time-code"
        />
        <FormErrors :errors="response?.errors" param="code" />
        <FormErrors :errors="totp?.errors || response?.errors" />
        <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
          $t('authentication.mfa_activate_totp.submit')
        }}</v-btn>
      </form>
      <v-btn class="mt-2" variant="outlined" :to="mfaOverviewPath">{{
        $t('authentication.mfa_activate_totp.back')
      }}</v-btn>
    </template>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import QrcodeVue from 'qrcode.vue'
import FormErrors from './FormErrors.vue'
import { getTOTPAuthenticator, activateTOTPAuthenticator } from '@/allauth/lib/allauth'

const router = useRouter()
const route = useRoute()

const code = ref('')
const loading = ref(false)
const response = ref(null)
const totp = ref(null)
const totpSecret = computed(() => totp.value?.meta?.secret || '')
const totpUrl = computed(() => totp.value?.meta?.totp_url || '')
const mfaOverviewPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)

onMounted(async () => {
  totp.value = await getTOTPAuthenticator()
})

async function submit() {
  loading.value = true
  try {
    response.value = await activateTOTPAuthenticator(code.value)
    if (response.value?.status === 200) {
      await router.replace(mfaOverviewPath.value)
    }
  } finally {
    loading.value = false
  }
}
</script>
