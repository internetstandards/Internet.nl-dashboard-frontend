<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
const props = defineProps({
  errors: { type: Array, default: () => [] },
  param: { type: String, default: '' },
})
const { t, te } = useI18n()
const errors = computed(() =>
  (props.errors || []).filter((error) => (error.param || '') === props.param),
)
function message(error) {
  const key = `authentication.error.${error.code}`
  return !['email_taken', 'max_email_addresses', 'unknown_email', 'invalid'].includes(error.code) &&
    te(key)
    ? t(key)
    : error.message || t('Unable to complete this request.')
}
</script>
<template>
  <div v-if="errors.length" role="alert">
    <ul class="design-form-errors">
      <li v-for="(error, index) in errors" :key="index">{{ message(error) }}</li>
    </ul>
  </div>
</template>
