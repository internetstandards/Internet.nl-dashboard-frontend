<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const features = [
  'manage_domains',
  'import_domains',
  'scan',
  'focus_on_metrics',
  'report_table',
  'report_bar_chart',
  'report_timeline',
  'export_spreadsheet',
  'report_sharing',
  'account_notifications',
]
const selected = ref(null)
const current = computed(() => (selected.value == null ? null : features[selected.value]))
const image = (feature) => `/static_frontend/images/demo/${feature}.png`
function move(delta) {
  selected.value = (selected.value + delta + features.length) % features.length
}
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ $t('Demo') }}</h1>
      <v-btn to="/home" variant="text" prepend-icon="$back">{{ $t('Home') }}</v-btn>
    </div>
    <div class="design-section" v-html="$t('tour.introduction')" />
    <v-card
      v-for="(feature, index) in features"
      :key="feature"
      class="design-demo-feature design-section"
    >
      <div class="design-form-card">
        <h2>{{ $t(`tour.${feature}.title`) }}</h2>
        <div v-html="$t(`tour.${feature}.introduction`)" />
      </div>
      <figure>
        <button
          type="button"
          class="design-demo-image"
          :aria-label="t('Enlarge screenshot: {title}', { title: t(`tour.${feature}.title`) })"
          @click="selected = index"
        >
          <img :src="image(feature)" :alt="t(`tour.${feature}.caption`)" loading="lazy" />
        </button>
        <figcaption>{{ $t(`tour.${feature}.caption`) }}</figcaption>
      </figure>
    </v-card>
    <v-dialog
      :model-value="selected != null"
      max-width="1400"
      :aria-label="t('Demo screenshot')"
      @update:model-value="
        (value) => {
          if (!value) selected = null
        }
      "
      ><v-card v-if="current"
        ><v-card-title class="design-heading"
          ><h2>{{ $t(`tour.${current}.title`) }}</h2>
          <v-btn
            icon="$close"
            variant="text"
            :aria-label="t('Close')"
            @click="selected = null" /></v-card-title
        ><v-card-text tabindex="0"
          ><img
            class="design-demo-enlarged"
            :src="image(current)"
            :alt="t(`tour.${current}.caption`)"
          />
          <p role="status">{{ $t(`tour.${current}.caption`) }}</p></v-card-text
        ><v-card-actions class="design-actions"
          ><v-btn prepend-icon="$back" @click="move(-1)">{{ $t('Previous screenshot') }}</v-btn
          ><v-btn append-icon="$forward" @click="move(1)">{{
            $t('Next screenshot')
          }}</v-btn></v-card-actions
        ></v-card
      ></v-dialog
    >
  </div>
</template>
