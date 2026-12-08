<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDesignPreferences } from '../preferences'
import DesignSettingsDropdown from './DesignSettingsDropdown.vue'
defineProps({ mobile: Boolean })
const { locale, t } = useI18n()
const { appearance, setLocale } = useDesignPreferences()
const languages = [
  { value: 'en', title: 'English', short: 'EN', lang: 'en' },
  { value: 'nl', title: 'Nederlands', short: 'NL', lang: 'nl' },
]
const themes = computed(() => [
  { value: 'system', title: t('System'), icon: 'system' },
  { value: 'light', title: t('Light'), icon: 'sun' },
  { value: 'dark', title: t('Dark'), icon: 'moon' },
])
</script>
<template>
  <div class="design-menu-settings" :class="{ 'is-mobile': mobile }">
    <DesignSettingsDropdown
      :model-value="locale"
      @update:model-value="setLocale"
      :mobile="mobile"
      :title="t('Language')"
      :label="
        t('Language: {language}', {
          language: `${mobile ? '' : `${locale.toUpperCase()}, `}${languages.find((item) => item.value === locale)?.title}`,
        })
      "
      icon="globe"
      :items="languages"
    />
    <DesignSettingsDropdown
      v-model="appearance"
      :mobile="mobile"
      :title="t('Theme')"
      :label="
        t('Theme: {theme}', { theme: themes.find((item) => item.value === appearance)?.title })
      "
      :icon="themes.find((item) => item.value === appearance)?.icon"
      :items="themes"
    />
  </div>
</template>
