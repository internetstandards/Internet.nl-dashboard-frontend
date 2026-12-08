<script setup>
import { useI18n } from 'vue-i18n'
import { errorMessage } from '../preferences'
defineProps({ loading: Boolean, error: { default: null } })
defineEmits(['retry'])
const { t } = useI18n()
</script>
<template>
  <v-progress-linear v-if="loading" indeterminate color="secondary" :aria-label="t('Loading')" />
  <v-alert v-if="error" type="error" variant="tonal" role="alert" class="design-section">
    {{ errorMessage(error) }}
    <template #append
      ><v-btn variant="text" @click="$emit('retry')">{{ t('Retry') }}</v-btn></template
    >
  </v-alert>
</template>
