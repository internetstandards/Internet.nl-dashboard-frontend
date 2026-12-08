<script setup>
import { ref } from 'vue'
import http from '@/httpclient'
import { dashboardStore } from '@/dashboardStore'
import { errorMessage } from './preferences'
const dashboard = dashboardStore()
const form = ref(null),
  busy = ref(false),
  success = ref(false),
  failure = ref('')
const draft = ref({
  access: ['api', 'dashboard'],
  name: '',
  email: '',
  mobile_phone_number: '',
  organization_name: '',
  nature_of_organization: '',
  chamber_of_commerce_number: '',
  reason_for_application: '',
  intended_usage_frequency: '',
  terms_of_use: [],
  captcha: '',
})
const nature = [
  ['government', 'government'],
  ['non-profit', 'non_profit'],
  ['dutch-cloud-community', 'dutch_cloud_community'],
  ['vereniging-van-registrars', 'registrar_community'],
  ['vital_infrastructure', 'vital_infrastructure'],
  ['hoster_in_hall_of_fame', 'hoster_in_hall_of_fame'],
  [
    'for_profit_organizations_supporting_non_profits',
    'for_profit_organizations_supporting_non_profits',
  ],
]
async function submit() {
  if (busy.value || !(await form.value.validate()).valid) return
  busy.value = true
  failure.value = ''
  try {
    await http.post('/api/v1/signup', { form_data: draft.value })
    success.value = true
  } catch (error) {
    failure.value = errorMessage(error)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div>
    <h1>{{ $t('signup.page.application_title') }}</h1>
    <p>
      {{ $t('signup.page.application_description') }} {{ $t('signup.page.access_restrictions') }}
    </p>
    <v-card class="design-form-card design-section"
      ><h2>{{ $t('signup.page.procedure_title') }}</h2>
      <div v-html="$t('signup.page.procedure_description')" />
      <h2>{{ $t('signup.page.support_title') }}</h2>
      <div v-html="$t('signup.page.support_description')" />
      <div class="design-actions">
        <v-btn to="/demo" variant="outlined">{{ $t('Demo') }}</v-btn
        ><v-btn href="https://github.com/internetstandards/Internet.nl-API-docs" variant="text">{{
          $t('signup.page.api_link')
        }}</v-btn>
      </div></v-card
    >
    <v-alert v-if="!dashboard.config.show?.signup_form" type="info" variant="tonal">{{
      $t('Access requests are currently closed.')
    }}</v-alert>
    <v-alert v-else-if="success" type="success" variant="tonal" role="status">{{
      $t('signup.form.access_requested')
    }}</v-alert>
    <v-card v-else class="design-form-card design-section"
      ><h2>{{ $t('signup.page.application_form_title') }}</h2>
      <v-alert v-if="failure" type="error" variant="tonal" role="alert">{{ failure }}</v-alert>
      <v-form ref="form" :disabled="busy" @submit.prevent="submit"
        ><div class="design-fields-grid">
          <v-text-field
            v-for="[field, type, autocomplete] in [
              ['name', 'text', 'name'],
              ['email', 'email', 'email'],
              ['mobile_phone_number', 'tel', 'tel'],
              ['organization_name', 'text', 'organization'],
            ]"
            :key="field"
            v-model="draft[field]"
            :type="type"
            :autocomplete="autocomplete"
            :label="$t(`signup.form.${field}`)"
            :rules="[(value) => !!value?.trim() || $t('This field is required.')]"
            required
          />
        </div>
        <v-select
          v-model="draft.nature_of_organization"
          :label="$t('signup.form.nature_of_organization')"
          :items="nature.map(([value, key]) => ({ value, title: $t(`signup.form.nature.${key}`) }))"
          :rules="[(value) => !!value || $t('This field is required.')]"
        />
        <v-alert
          v-if="draft.nature_of_organization === 'vital_infrastructure'"
          type="info"
          variant="tonal"
          >{{ $t('signup.form.please_explain_vital_infrastructure') }}</v-alert
        >
        <v-text-field
          v-model="draft.chamber_of_commerce_number"
          :label="$t('signup.form.chamber_of_commerce_number')"
          :hint="$t('signup.form.chamber_of_commerce_number_description')"
          persistent-hint
        />
        <v-textarea
          v-model="draft.reason_for_application"
          :label="$t('signup.form.reason_for_application')"
          :hint="$t('signup.form.reason_for_application_description')"
          persistent-hint
          :rules="[(value) => !!value?.trim() || $t('This field is required.')]"
          required
        />
        <v-text-field
          v-model="draft.intended_usage_frequency"
          :label="$t('signup.form.intended_usage_frequency')"
          :hint="$t('signup.form.intended_usage_frequency_description')"
          persistent-hint
          :rules="[(value) => !!value?.trim() || $t('This field is required.')]"
          required
        />
        <v-text-field
          v-model="draft.captcha"
          :label="$t('signup.form.captcha_title')"
          :hint="$t('signup.form.captcha_description')"
          persistent-hint
          :rules="[(value) => value === '42' || $t('Enter the answer to the question.')]"
          required
        />
        <div class="design-section" v-html="$t('signup.form.terms_of_use_description')" />
        <v-checkbox
          v-model="draft.terms_of_use"
          value="accepted"
          :label="$t('signup.form.terms_of_use_accept')"
          :rules="[(value) => value.includes('accepted') || $t('Accept the terms to continue.')]"
        />
        <v-btn type="submit" color="primary" :loading="busy">{{
          $t('signup.form.submit')
        }}</v-btn></v-form
      ></v-card
    >
  </div>
</template>
