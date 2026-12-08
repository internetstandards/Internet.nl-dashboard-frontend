<template>
  <section>
    <h1>{{ $t('authentication.password_reset_complete.title') }}</h1>
    <p>{{ $t('authentication.password_reset_complete.intro') }}</p>

    <FormErrors :errors="nonFieldErrors" />

    <template v-if="hasKeyError">
      <FormErrors :errors="keyErrors" param="key" />
    </template>

    <form v-else @submit.prevent="submit">
      <v-text-field
        id="password-reset-new-1"
        :label="$t('authentication.password_reset_complete.password')"
        v-model="password1"
        type="password"
        autocomplete="new-password"
        required
      />
      <FormErrors :errors="response?.errors" param="password" />

      <v-text-field
        id="password-reset-new-2"
        :label="$t('authentication.password_reset_complete.password_again')"
        v-model="password2"
        type="password"
        required
        autocomplete="current-password"
      />
      <FormErrors :errors="password2Errors" param="password2" />

      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.password_reset_complete.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import { getPasswordReset, resetPassword } from '@/allauth/lib/allauth'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const key = ref(String(route.query.key || ''))
const keyErrors = ref([])
const hasKeyError = ref(false)
const response = ref(null)
const loading = ref(false)
const password1 = ref('')
const password2 = ref('')
const password2Errors = ref([])
const fieldErrorParams = new Set(['key', 'password', 'password2'])
const nonFieldErrors = computed(() =>
  (response.value?.errors || []).filter((error) => !fieldErrorParams.has(error?.param)),
)

onMounted(async () => {
  if (!key.value) {
    hasKeyError.value = true
    keyErrors.value = [
      { param: 'key', message: t('authentication.password_reset_complete.missing_key') },
    ]
    return
  }

  const resetInfo = await getPasswordReset(key.value)
  if (resetInfo.status !== 200) {
    hasKeyError.value = true
    keyErrors.value = resetInfo.errors || [
      { param: 'key', message: t('authentication.password_reset_complete.invalid_key') },
    ]
  }
})

async function submit() {
  if (password1.value !== password2.value) {
    password2Errors.value = [
      {
        param: 'password2',
        message: t('authentication.password_reset_complete.password_mismatch'),
      },
    ]
    return
  }

  password2Errors.value = []
  loading.value = true
  try {
    response.value = await resetPassword({ key: key.value, password: password1.value })
    if ([200, 401].includes(response.value?.status)) {
      await router.replace('/account/login')
    }
  } finally {
    loading.value = false
  }
}
</script>
