<template>
  <section>
    <h1>{{ $t('authentication.reauthenticate.title') }}</h1>
    <p>{{ $t('authentication.reauthenticate.intro') }}</p>

    <form @submit.prevent="submit">
      <v-text-field
        id="reauth-password"
        :label="$t('authentication.reauthenticate.password')"
        v-model="password"
        type="password"
        required
        autocomplete="current-password"
      />
      <FormErrors :errors="response?.errors" param="password" />
      <FormErrors :errors="response?.errors" />
      <v-btn type="submit" class="mt-3" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.reauthenticate.submit')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthReauthenticate' })
import { useRouter } from './navigation'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import FormErrors from './FormErrors.vue'
import { reauthenticate } from '@/allauth/lib/allauth'

const router = useRouter()
const route = useRoute()

const password = ref('')
const response = ref(null)
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    response.value = await reauthenticate({ password: password.value })
    if (response.value?.status === 200) {
      const nextPath = route.query.next || '/account'
      await router.replace(String(nextPath))
    }
  } finally {
    loading.value = false
  }
}
</script>
