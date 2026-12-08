<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQueryClient } from '@tanstack/vue-query'
import http from '@/httpclient'
import { useAdminAccounts } from './workspaceQueries'
import { errorMessage } from './preferences'
import DesignQueryState from './components/DesignQueryState.vue'
const { t } = useI18n()
const client = useQueryClient()
const mode = ref('existing')
const form = ref(null)
const busy = ref(false)
const checking = ref(false)
const validCredentials = ref(null)
const error = ref('')
const success = ref('')
const draft = ref({
  new_username: '',
  new_email_address: '',
  new_password: '',
  use_existing_account_id: null,
  new_account_name: '',
  new_account_internet_nl_api_username: '',
  new_account_internet_nl_api_password: '',
})
const { data, isPending, error: queryError, refetch } = useAdminAccounts()
const accounts = computed(() =>
  (data.value?.accounts || []).map((account) => ({
    title: `${account.id}: ${account.name}`,
    value: account.id,
  })),
)
const required = (value) => !!String(value || '').trim() || t('This field is required.')
watch(
  () => [
    draft.value.new_account_internet_nl_api_username,
    draft.value.new_account_internet_nl_api_password,
  ],
  () => {
    validCredentials.value = null
  },
)
async function checkCredentials() {
  if (checking.value) return
  checking.value = true
  error.value = ''
  try {
    validCredentials.value = (
      await http.post('/api/v1/admin/accounts/api-credential-check', {
        new_account_internet_nl_api_username: draft.value.new_account_internet_nl_api_username,
        new_account_internet_nl_api_password: draft.value.new_account_internet_nl_api_password,
      })
    ).data.can_connect_to_internet_nl_api
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    checking.value = false
  }
}
async function save() {
  if (busy.value || !(await form.value.validate()).valid) return
  busy.value = true
  error.value = ''
  success.value = ''
  const payload = {
    ...draft.value,
    new_username: draft.value.new_username.trim(),
    new_email_address: draft.value.new_email_address.trim(),
  }
  if (mode.value === 'existing') {
    payload.new_account_name = ''
    payload.new_account_internet_nl_api_username = ''
    payload.new_account_internet_nl_api_password = ''
  } else {
    payload.use_existing_account_id = null
    payload.new_account_name = payload.new_account_name.trim()
  }
  try {
    await http.post('/api/v1/admin/accounts', payload)
    success.value = t('User {name} created.', { name: payload.new_username })
    draft.value.new_password = ''
    draft.value.new_account_internet_nl_api_password = ''
    await client.invalidateQueries({ queryKey: ['design', 'accounts'] })
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t('Add user') }}</h1>
      <v-btn to="/switch-account" variant="text" prepend-icon="$back">{{ t('Accounts') }}</v-btn>
    </div>
    <DesignQueryState :loading="isPending" :error="queryError" @retry="refetch()" />
    <v-alert v-if="error" type="error" variant="tonal" role="alert" class="design-section">{{
      error
    }}</v-alert>
    <v-alert v-if="success" type="success" variant="tonal" role="status" class="design-section">{{
      success
    }}</v-alert>
    <v-form ref="form" :disabled="busy" @submit.prevent="save">
      <div class="design-list-form-sections design-add-user-sections">
        <v-card class="design-form-card"
          ><h2>{{ t('Account') }}</h2>
          <v-select
            v-model="mode"
            :label="t('Account setup')"
            :items="[
              { title: t('Existing account'), value: 'existing' },
              { title: t('New account'), value: 'new' },
            ]"
          />
          <v-autocomplete
            v-if="mode === 'existing'"
            v-model="draft.use_existing_account_id"
            :items="accounts"
            :label="t('Select an account')"
            :rules="[required]"
          />
          <template v-else>
            <v-text-field
              v-model="draft.new_account_name"
              :label="t('Account name')"
              maxlength="120"
              :rules="[required]"
            />
            <h3>{{ t('Internet.nl API credentials') }}</h3>
            <p class="design-muted">{{ t('API credentials can be configured later.') }}</p>
            <v-text-field
              v-model="draft.new_account_internet_nl_api_username"
              :label="t('API username')"
              autocomplete="off"
              maxlength="120"
            />
            <v-text-field
              v-model="draft.new_account_internet_nl_api_password"
              :label="t('API password')"
              type="password"
              autocomplete="new-password"
              maxlength="120"
            />
            <v-btn
              variant="outlined"
              :loading="checking"
              :disabled="
                busy ||
                !draft.new_account_internet_nl_api_username ||
                !draft.new_account_internet_nl_api_password
              "
              @click="checkCredentials"
              >{{ t('Check API credentials') }}</v-btn
            >
            <p v-if="validCredentials != null" role="status" class="design-section">
              {{
                t(
                  validCredentials
                    ? 'API credentials are valid.'
                    : 'Unable to connect with these API credentials.',
                )
              }}
            </p>
          </template>
        </v-card>
        <v-card class="design-form-card"
          ><h2>{{ t('User') }}</h2>
          <v-text-field
            v-model="draft.new_username"
            :label="t('Username')"
            autocomplete="off"
            maxlength="120"
            :rules="[required]"
          />
          <v-text-field
            v-model="draft.new_email_address"
            :label="t('Email address')"
            type="email"
            autocomplete="off"
            maxlength="254"
            :rules="[required]"
          />
          <v-text-field
            v-model="draft.new_password"
            :label="t('Password')"
            type="password"
            autocomplete="new-password"
            :rules="[(value) => value.length >= 12 || t('Use at least 12 characters.')]"
            :hint="t('Use at least 12 characters.')"
            persistent-hint
          />
        </v-card>
      </div>
      <div class="design-actions design-section">
        <v-btn color="primary" variant="flat" type="submit" :loading="busy" :disabled="checking">{{
          t('Create user')
        }}</v-btn
        ><v-btn to="/switch-account" variant="text" :disabled="busy">{{ t('Cancel') }}</v-btn>
      </div>
    </v-form>
  </div>
</template>
