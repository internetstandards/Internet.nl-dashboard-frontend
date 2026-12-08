<script setup>
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorMessage, formatDate } from '../preferences'
import DesignBatchProgress from './DesignBatchProgress.vue'
const props = defineProps({
  listId: { type: Number, default: null },
  revision: { type: Number, default: 0 },
})
const emit = defineEmits(['changed'])
const { t, locale } = useI18n()
const source = inject('designDomainSource')
const batches = ref([])
const opened = ref([])
const error = ref('')
let active = true
async function refresh() {
  try {
    const data = await source.batches(props.listId)
    if (active) {
      batches.value = props.listId
        ? data.filter((batch) => !['completed', 'cancelled'].includes(batch.status))
        : data
      error.value = ''
    }
  } catch (failure) {
    if (active) error.value = errorMessage(failure)
  }
}
function changed() {
  emit('changed')
  refresh()
}
watch(() => props.revision, refresh)
onMounted(refresh)
onBeforeUnmount(() => {
  active = false
})
</script>
<template>
  <section v-if="batches.length || error" class="design-section">
    <div class="design-heading">
      <h2>{{ t(listId ? 'Pending imports' : 'Recent imports') }}</h2>
      <v-btn variant="text" size="small" prepend-icon="$refresh" @click="refresh">{{
        t('Refresh imports')
      }}</v-btn>
    </div>
    <v-alert v-if="error" type="error" variant="tonal" role="alert">{{ error }}</v-alert>
    <v-expansion-panels v-model="opened" multiple variant="accordion">
      <v-expansion-panel v-for="batch in batches" :key="batch.id" :value="batch.id">
        <v-expansion-panel-title
          >{{ batch.filename || t('Pasted domains') }} · {{ t(batch.status) }} ·
          {{ formatDate(batch.created_on, locale) }}</v-expansion-panel-title
        >
        <v-expansion-panel-text
          ><DesignBatchProgress v-if="opened.includes(batch.id)" :batch="batch" @changed="changed"
        /></v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </section>
</template>
