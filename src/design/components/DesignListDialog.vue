<script setup>
import { computed, inject, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDisplay } from 'vuetify'
import { frequencies, scanTypes, newList } from '../domainSource'
import { errorMessage } from '../preferences'
const props = defineProps({ list: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved'])
const { t } = useI18n()
const { smAndDown } = useDisplay()
const source = inject('designDomainSource')
const draft = ref({ ...newList(), ...props.list })
const creating = computed(() => !props.list)
const busy = ref(false)
const error = ref('')
const form = ref(null)
const types = computed(() => scanTypes.map((item) => ({ ...item, title: t(item.title) })))
const schedules = computed(() => frequencies.map((item) => ({ ...item, title: t(item.title) })))
async function save() {
  if (!(await form.value.validate()).valid || busy.value) return
  busy.value = true
  error.value = ''
  try {
    emit(
      'saved',
      await source.saveList({ ...draft.value, name: draft.value.name.trim() }, creating.value),
    )
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
function generateCode() {
  draft.value.default_public_share_code_for_new_reports = Array.from(
    crypto.getRandomValues(new Uint8Array(18)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
}
</script>
<template>
  <v-dialog
    :model-value="true"
    :persistent="busy"
    :fullscreen="smAndDown"
    max-width="1000"
    scrollable
    class="design-list-dialog"
    aria-labelledby="design-list-dialog-title"
    @update:model-value="!$event && emit('close')"
  >
    <v-card>
      <v-card-title id="design-list-dialog-title" tag="h2">{{
        t(creating ? 'Create a domain list' : 'List settings')
      }}</v-card-title>
      <v-card-text>
        <v-alert v-if="error" type="error" variant="tonal" role="alert" class="design-section">{{
          error
        }}</v-alert>
        <v-form id="design-list-form" ref="form" :disabled="busy" @submit.prevent="save">
          <div class="design-list-form-sections">
            <section aria-labelledby="design-list-fields-title" class="design-list-form-section">
              <h3 id="design-list-fields-title">
                <v-icon icon="$folder" size="24" />{{ t('List') }}
              </h3>
              <div class="design-field">
                <label for="design-list-name">{{ t('List name') }}</label
                ><v-text-field
                  id="design-list-name"
                  v-model="draft.name"
                  maxlength="120"
                  counter="120"
                  autofocus
                  :rules="[(value) => !!value?.trim() || t('Enter a list name.')]"
                />
              </div>
              <div class="design-field">
                <label for="design-list-type">{{ t('Scan type') }}</label
                ><v-select
                  id="design-list-type"
                  v-model="draft.scan_type"
                  :items="types"
                  :menu-props="{ attach: '#design-list-form' }"
                />
              </div>
              <div class="design-field">
                <label for="design-list-schedule">{{ t('Scan schedule') }}</label
                ><v-select
                  id="design-list-schedule"
                  v-model="draft.automated_scan_frequency"
                  :items="schedules"
                  :menu-props="{ attach: '#design-list-form' }"
                />
              </div>
              <v-switch v-model="draft.enable_scans" :label="t('Enable scanning')" hide-details />
            </section>
            <section aria-labelledby="design-sharing-fields-title" class="design-list-form-section">
              <h3 id="design-sharing-fields-title">
                <v-icon icon="$shield" size="24" />{{ t('Sharing') }}
              </h3>
              <v-switch
                v-model="draft.automatically_share_new_reports"
                :label="t('Automatically share new reports')"
                hide-details
              />
              <p class="design-form-hint design-muted">
                {{ t('Shared reports can be opened using a direct link.') }}
              </p>
              <div class="design-field">
                <label for="design-list-share-code">{{ t('Default share code') }}</label
                ><v-text-field
                  id="design-list-share-code"
                  v-model="draft.default_public_share_code_for_new_reports"
                  maxlength="64"
                  :hint="t('Leave empty to share without a code.')"
                  persistent-hint
                />
              </div>
              <v-btn
                variant="outlined"
                prepend-icon="$refresh"
                :aria-label="t('Generate a share code')"
                :disabled="busy"
                @click="generateCode"
                >{{ t('Generate a share code') }}</v-btn
              >
              <v-switch
                v-model="draft.enable_report_sharing_page"
                :label="t('Include shared reports on the account overview')"
                hide-details
                class="design-section"
              />
            </section>
          </div>
        </v-form>
      </v-card-text>
      <v-card-actions class="design-list-dialog-actions"
        ><v-btn variant="text" :disabled="busy" @click="emit('close')">{{ t('Cancel') }}</v-btn
        ><v-btn
          color="primary"
          variant="flat"
          form="design-list-form"
          type="submit"
          :loading="busy"
          >{{ t(creating ? 'Create list' : 'Save changes') }}</v-btn
        ></v-card-actions
      >
    </v-card>
  </v-dialog>
</template>
