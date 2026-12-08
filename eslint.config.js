import pluginVue from 'eslint-plugin-vue'
import vueTsEslintConfig from '@vue/eslint-config-typescript'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

export default [
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  {
    name: 'app/files-to-ignore',
    ignores: ['**/dist/**', '**/dist-ssr/**', '**/coverage/**', '**/.direnv/**', '**/.cache/**'],
  },

  ...pluginVue.configs['flat/essential'],
  ...vueTsEslintConfig(),
  
  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*'],
  },
  skipFormatting,
  {
    files: ['src/design/**/*.vue'],
    rules: {
      // This prototype deliberately keeps JavaScript; a TS migration is out of scope.
      'vue/block-lang': ['error', {script: {lang: ['js'], allowNoLang: true}}],
      'vue/valid-v-slot': ['error', {allowModifiers: true}],
    },
  },
]
