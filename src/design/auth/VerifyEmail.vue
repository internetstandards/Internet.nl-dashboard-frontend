<template>
  <section>
    <h1>{{ $t('authentication.verify_email.title') }}</h1>

    <template v-if="verification && verification.status === 200">
      <p>
        {{
          $t('authentication.verify_email.confirm_for', {
            email: verification.data.email,
            user: verification.data.user?.str || $t('authentication.verify_email.this_account'),
          })
        }}
      </p>
      <v-btn variant="flat" color="primary" :disabled="loading" @click="submit">{{
        $t('authentication.verify_email.submit')
      }}</v-btn>
    </template>

    <template v-else-if="verification && verification.data?.email">
      <p>
        {{
          $t('authentication.verify_email.already_confirmed', { email: verification.data.email })
        }}
      </p>
    </template>

    <template v-else>
      <p>{{ $t('authentication.verify_email.invalid_link') }}</p>
    </template>

    <FormErrors :errors="response?.errors" />
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { getEmailVerification, verifyEmail } from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'

const route = useRoute()
const router = useRouter()
const allauth = allauthStore()

const loading = ref(false)
const verification = ref(null)
const response = ref(null)
const successPath = computed(() =>
  route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/email'
    : '/profile/authentication/email',
)

onMounted(async () => {
  verification.value = await getEmailVerification(route.params.key)
})

async function submit() {
  loading.value = true
  try {
    response.value = await verifyEmail(route.params.key)
    if ([200, 401].includes(response.value?.status)) {
      await allauth.syncDashboardSession()
      await router.replace(successPath.value)
    }
  } finally {
    loading.value = false
  }
}
</script>
