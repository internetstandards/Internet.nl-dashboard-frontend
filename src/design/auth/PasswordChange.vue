<template>
  <section>
    <h1>{{ $t('authentication.password_change.title') }}</h1>

    <form @submit.prevent="submit">
      <v-text-field
        id="password-change-current"
        :label="$t('authentication.password_change.current_password')"
        v-model="currentPassword"
        type="password"
        autocomplete="current-password"
      />
      <FormErrors :errors="response?.errors" param="current_password" />

      <v-text-field
        id="password-change-new-1"
        :label="$t('authentication.password_change.new_password')"
        v-model="password1"
        type="password"
        autocomplete="new-password"
        required
      />
      <FormErrors :errors="response?.errors" param="new_password" />

      <v-text-field
        id="password-change-new-2"
        :label="$t('authentication.password_change.new_password_again')"
        v-model="password2"
        type="password"
        required
        autocomplete="current-password"
      />
      <FormErrors :errors="password2Errors" param="password2" />

      <FormErrors :errors="nonFieldErrors" />

      <v-btn type="submit" class="mt-3" variant="flat" color="primary" :disabled="loading">{{
        $t('authentication.password_change.save')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
import { useRouter } from './navigation'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import { changePassword } from '@/allauth/lib/allauth'
import { pathForPendingFlow } from './flows'

const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const currentPassword = ref('')
const password1 = ref('')
const password2 = ref('')
const password2Errors = ref([])
const response = ref(null)
const loading = ref(false)
const fieldErrorParams = new Set(['current_password', 'new_password', 'password2'])

const nonFieldErrors = computed(() =>
  (response.value?.errors || []).filter((error) => !fieldErrorParams.has(error?.param)),
)

async function submit() {
  if (password1.value !== password2.value) {
    password2Errors.value = [
      { param: 'password2', message: t('authentication.password_change.password_mismatch') },
    ]
    return
  }

  password2Errors.value = []
  loading.value = true
  try {
    const payload = {
      new_password: password1.value,
    }
    if (currentPassword.value) {
      payload.current_password = currentPassword.value
    }

    response.value = await changePassword(payload)

    if (response.value?.status === 200) {
      const successPath = route.path.startsWith('/profile') ? '/profile/authentication' : '/account'
      await router.replace(successPath)
      return
    }

    const pendingPath = pathForPendingFlow(response.value)
    if (pendingPath) {
      const next = encodeURIComponent(route.fullPath)
      await router.replace(`${pendingPath}?next=${next}`)
    }
  } finally {
    loading.value = false
  }
}
</script>
