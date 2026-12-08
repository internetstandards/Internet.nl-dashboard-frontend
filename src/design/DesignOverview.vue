<script setup>
import { computed } from 'vue'
import { useTheme } from 'vuetify'
import { useI18n } from 'vue-i18n'
import { useDesignPreferences } from './preferences'
const theme = useTheme()
const { t } = useI18n()
const { skin } = useDesignPreferences()
const skins = computed(() => [
  { title: 'Internet.nl', value: 'internetnl' },
  { title: t('No skin'), value: 'neutral' },
])
const swatches = computed(() =>
  ['primary', 'secondary', 'background', 'surface', 'success', 'warning', 'error', 'info'].map(
    (name) => ({ name, color: theme.current.value.colors[name] }),
  ),
)
</script>
<template>
  <div>
    <div class="design-heading">
      <h1>{{ t('Design system') }}</h1>
      <v-btn to="/domains" color="primary" variant="flat" append-icon="$forward">{{
        t('Open domains')
      }}</v-btn>
    </div>
    <v-card class="design-card-content">
      <h2>{{ t('Appearance') }}</h2>
      <p class="design-muted">
        {{ t('Skin applies to the prototype. Language and theme are in the menu.') }}
      </p>
      <v-select
        v-model="skin"
        :items="skins"
        :label="t('Skin')"
        hide-details
        class="design-skin-select"
      />
    </v-card>
    <v-card class="design-card-content design-section">
      <h2>{{ t('Colours') }}</h2>
      <div class="design-swatch-grid">
        <div v-for="swatch in swatches" :key="swatch.name">
          <div class="design-swatch-color" :style="{ backgroundColor: swatch.color }" />
          <div class="design-swatch-label">
            <strong>{{ swatch.name }}</strong
            ><br /><code>{{ swatch.color }}</code>
          </div>
        </div>
      </div>
    </v-card>
    <v-card class="design-card-content design-section">
      <h2>{{ t('Components') }}</h2>
      <div class="design-actions">
        <v-btn color="primary" variant="flat" to="/domains" prepend-icon="$plus">{{
          t('Create a list')
        }}</v-btn
        ><v-btn variant="outlined" to="/domains">{{ t('View domains') }}</v-btn
        ><v-chip color="info" prepend-icon="$refresh">{{ t('Scanning') }}</v-chip>
      </div>
    </v-card>
  </div>
</template>
