<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import http from '@/httpclient'
import { reportSettingsData, useReportPreferences } from '../reportPreferences'
import { hierarchy, metricText } from '../reportModel'
import { errorMessage } from '../preferences'
import DesignQueryState from './DesignQueryState.vue'
const props = defineProps({ type: { type: String, required: true } })
const { t, locale } = useI18n()
const { preferences, isPending, error, refetch } = useReportPreferences()
const draft = ref({}),
  busy = ref(false),
  failure = ref(''),
  saved = ref(false)
const categories = computed(() => hierarchy(props.type, locale.value))
watch(
  preferences,
  (value) => {
    draft.value = structuredClone(value)
  },
  { immediate: true },
)
function select(category, visible) {
  for (const field of category.categories.flatMap((sub) => sub.fields))
    draft.value[field.name] = { ...draft.value[field.name], visible }
}
function reset() {
  draft.value = structuredClone(preferences.value)
  saved.value = false
}
async function save() {
  if (busy.value) return
  busy.value = true
  failure.value = ''
  saved.value = false
  for (const group of categories.value)
    draft.value[group.key].visible = group.categories.some((sub) =>
      sub.fields.some((field) => draft.value[field.name]?.visible),
    )
  try {
    const response = await http.post('/api/v1/settings/account/report', { filters: draft.value })
    reportSettingsData(response.data)
    await refetch()
    saved.value = true
  } catch (error) {
    failure.value = errorMessage(error)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div>
    <h2>{{ t(type === 'web' ? 'Website metrics' : 'Email metrics') }}</h2>
    <p>{{ t('These report preferences apply to everyone in this account.') }}</p>
    <DesignQueryState :loading="isPending" :error="error" @retry="refetch()" /><v-alert
      v-if="failure"
      type="error"
      variant="tonal"
      role="alert"
      >{{ failure }}</v-alert
    ><v-alert v-if="saved" type="success" variant="tonal" role="status">{{
      t('Report preferences saved.')
    }}</v-alert>
    <form v-if="!isPending && !error && Object.keys(draft).length" @submit.prevent="save">
      <fieldset :disabled="busy" class="design-settings-fieldset">
        <v-expansion-panels multiple
          ><v-expansion-panel v-for="category in categories" :key="category.key"
            ><v-expansion-panel-title
              ><h3>{{ category.label }}</h3></v-expansion-panel-title
            ><v-expansion-panel-text>
              <v-switch
                v-if="draft[category.key]"
                v-model="draft[category.key].show_dynamic_average"
                :label="t('Include category average')"
              />
              <div class="design-actions">
                <v-btn variant="text" @click="select(category, true)">{{
                  t('Show all metrics')
                }}</v-btn
                ><v-btn variant="text" @click="select(category, false)">{{
                  t('Hide all metrics')
                }}</v-btn>
              </div>
              <section
                v-for="subcategory in category.categories"
                :key="subcategory.key || subcategory.label"
                class="design-section"
              >
                <h4>{{ subcategory.label }}</h4>
                <v-checkbox
                  v-for="field in subcategory.fields"
                  :key="field.name"
                  v-model="draft[field.name].visible"
                  :label="metricText(field.name, locale)"
                  hide-details
                />
              </section> </v-expansion-panel-text></v-expansion-panel></v-expansion-panels
        ><v-switch
          v-if="draft[type]"
          v-model="draft[type].show_dynamic_average"
          :label="t('Include report average')"
        />
        <div class="design-actions design-section">
          <v-btn variant="outlined" @click="reset">{{ t('Reset this form') }}</v-btn
          ><v-btn type="submit" color="primary" :loading="busy">{{ t('Save settings') }}</v-btn>
        </div>
      </fieldset>
    </form>
  </div>
</template>
