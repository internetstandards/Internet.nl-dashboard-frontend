<template>
  <section>
    <h1>{{ $t('authentication.mfa_overview.title') }}</h1>

    <h2>{{ $t('authentication.mfa_overview.authenticator_app') }}</h2>
    <p v-if="totp">{{ $t('authentication.mfa_overview.authenticator_active') }}</p>
    <p v-else>{{ $t('authentication.mfa_overview.authenticator_inactive') }}</p>
    <v-btn v-if="totp" size="small" variant="outlined" :to="`${mfaBasePath}/totp/deactivate`">{{
      $t('authentication.mfa_overview.deactivate')
    }}</v-btn>
    <v-btn v-else size="small" variant="outlined" :to="`${mfaBasePath}/totp/activate`">{{
      $t('authentication.mfa_overview.activate')
    }}</v-btn>

    <h2>{{ $t('authentication.mfa_overview.security_keys') }}</h2>
    <p v-if="webauthnCount">
      {{ $t('authentication.mfa_overview.security_keys_configured', { count: webauthnCount }) }}
    </p>
    <p v-else>{{ $t('authentication.mfa_overview.security_keys_none') }}</p>
    <v-btn v-if="webauthnCount" size="small" variant="outlined" :to="`${mfaBasePath}/webauthn`">{{
      $t('authentication.mfa_overview.manage')
    }}</v-btn>
    <v-btn v-else size="small" variant="outlined" :to="`${mfaBasePath}/webauthn/add`">{{
      $t('authentication.mfa_overview.add')
    }}</v-btn>

    <h2>{{ $t('authentication.mfa_overview.recovery_codes') }}</h2>
    <p v-if="recoveryCodes">
      {{
        $t('authentication.mfa_overview.recovery_codes_available', {
          unused: recoveryCodes.unused_code_count,
          total: recoveryCodes.total_code_count,
        })
      }}
    </p>
    <p v-else>{{ $t('authentication.mfa_overview.recovery_codes_none') }}</p>
    <div v-if="hasSecondFactor" class="design-actions">
      <v-btn
        v-if="recoveryCodes"
        size="small"
        variant="outlined"
        :to="`${mfaBasePath}/recovery-codes`"
        >{{ $t('authentication.mfa_overview.view') }}</v-btn
      >
      <v-btn size="small" variant="outlined" :to="`${mfaBasePath}/recovery-codes/generate`">{{
        $t('authentication.mfa_overview.generate')
      }}</v-btn>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getAuthenticators, AuthenticatorType } from '@/allauth/lib/allauth'

const route = useRoute()
const authenticators = ref([])

onMounted(async () => {
  const response = await getAuthenticators()
  if (response.status === 200) {
    authenticators.value = response.data
  }
})

const totp = computed(() =>
  authenticators.value.find((entry) => entry.type === AuthenticatorType.TOTP),
)
const webauthnCount = computed(
  () => authenticators.value.filter((entry) => entry.type === AuthenticatorType.WEBAUTHN).length,
)
const recoveryCodes = computed(() =>
  authenticators.value.find((entry) => entry.type === AuthenticatorType.RECOVERY_CODES),
)
const hasSecondFactor = computed(() => Boolean(totp.value || webauthnCount.value))
const mfaBasePath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/2fa'
    : '/profile/authentication/2fa',
)
</script>
