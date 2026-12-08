<template>
  <section>
    <h1>{{ $t('authentication.email.title') }}</h1>

    <DesignDataTable :label="$t('Authentication')">
      <thead>
        <tr>
          <th>{{ $t('authentication.email.table.email') }}</th>
          <th>{{ $t('authentication.email.table.verified') }}</th>
          <th>{{ $t('authentication.email.table.primary') }}</th>
          <th>{{ $t('authentication.email.table.actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="emailAddress in emailAddresses" :key="emailAddress.email">
          <td>{{ emailAddress.email }}</td>
          <td>
            {{
              emailAddress.verified ? $t('authentication.email.yes') : $t('authentication.email.no')
            }}
          </td>
          <td>
            <v-chip v-if="emailAddress.primary" size="small">{{
              $t('authentication.email.yes')
            }}</v-chip>
            <v-btn
              v-else
              variant="text"
              :disabled="loading"
              :aria-label="`${$t('Make primary')}: ${emailAddress.email}`"
              @click="markAsPrimary(emailAddress.email)"
              >{{ $t('Make primary') }}</v-btn
            >
          </td>
          <td>
            <v-btn
              v-if="!emailAddress.verified"
              size="small"
              variant="outlined"
              class="me-1"
              @click="requestVerification(emailAddress.email)"
            >
              {{ $t('authentication.email.resend_verification') }}
            </v-btn>
            <v-btn
              v-if="!emailAddress.primary"
              size="small"
              variant="outlined"
              color="error"
              @click="removeEmail(emailAddress.email)"
            >
              {{ $t('authentication.email.remove') }}
            </v-btn>
          </td>
        </tr>
      </tbody>
    </DesignDataTable>

    <v-alert
      v-if="verificationNotice"
      :type="verificationNoticeVariant === 'success' ? 'success' : 'error'"
      variant="tonal"
      class="mt-3"
    >
      {{ verificationNotice }}
    </v-alert>
    <FormErrors :errors="verificationResponse?.errors" param="email" />
    <FormErrors :errors="verificationResponse?.errors" />

    <h2>{{ $t('authentication.email.add_title') }}</h2>
    <form @submit.prevent="addNewEmail">
      <v-text-field
        id="new-email"
        :label="$t('authentication.email.email_label')"
        v-model="email"
        type="email"
        required
      />
      <FormErrors :errors="response?.errors" param="email" />
      <FormErrors :errors="response?.errors" />
      <v-btn class="mt-3" type="submit" :disabled="loading" variant="flat" color="primary">{{
        $t('authentication.email.add')
      }}</v-btn>
    </form>
  </section>
</template>

<script setup>
defineOptions({ name: 'DesignAuthEmail' })
import DesignDataTable from '../components/DesignDataTable.vue'
import { useRouter } from './navigation'
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import FormErrors from './FormErrors.vue'
import {
  getEmailAddresses,
  addEmail,
  deleteEmail,
  markEmailAsPrimary,
  requestEmailVerification,
} from '@/allauth/lib/allauth'
import { allauthStore } from '@/allauthStore'

const route = useRoute()
const router = useRouter()
const allauth = allauthStore()
const { t } = useI18n()

const emailAddresses = ref([])
const email = ref('')
const response = ref(null)
const verificationResponse = ref(null)
const verificationNotice = ref('')
const verificationNoticeVariant = ref('danger')
const loading = ref(false)

onMounted(async () => {
  await refreshEmails()
})

async function refreshEmails() {
  loading.value = true
  try {
    const resp = await getEmailAddresses()
    if (resp.status === 200) {
      emailAddresses.value = resp.data
    }
  } finally {
    loading.value = false
  }
}

function maybeRedirectToVerification() {
  if (!allauth.config?.data?.account?.email_verification_by_code_enabled) {
    return
  }

  const targetPath = route.path.startsWith('/profile/authentication')
    ? '/profile/authentication/verify-email'
    : '/account/verify-email'
  router.push(targetPath)
}

async function addNewEmail() {
  loading.value = true
  try {
    response.value = await addEmail(email.value)
    if (response.value?.status === 200) {
      emailAddresses.value = response.value.data
      email.value = ''
      maybeRedirectToVerification()
    }
  } finally {
    loading.value = false
  }
}

async function removeEmail(value) {
  loading.value = true
  try {
    response.value = await deleteEmail(value)
    if (response.value?.status === 200) {
      emailAddresses.value = response.value.data
    }
  } finally {
    loading.value = false
  }
}

async function markAsPrimary(value) {
  loading.value = true
  try {
    response.value = await markEmailAsPrimary(value)
    if (response.value?.status === 200) {
      emailAddresses.value = response.value.data
    }
  } finally {
    loading.value = false
  }
}

async function requestVerification(value) {
  loading.value = true
  try {
    verificationResponse.value = null
    verificationNotice.value = ''

    verificationResponse.value = await requestEmailVerification(value)
    if (verificationResponse.value?.status === 200) {
      verificationNoticeVariant.value = 'success'
      verificationNotice.value = t('authentication.email.verification_sent')
      maybeRedirectToVerification()
      return
    }

    verificationNoticeVariant.value = 'danger'
    if (verificationResponse.value?.status === 403) {
      verificationNotice.value = t('authentication.email.verification_recently_sent')
    } else if (verificationResponse.value?.status === 409) {
      verificationNotice.value = t('authentication.email.verification_not_pending')
    } else if (verificationResponse.value?.errors?.length) {
      verificationNotice.value = ''
    } else {
      verificationNotice.value = t('authentication.email.verification_failed')
    }
  } finally {
    loading.value = false
  }
}
</script>
