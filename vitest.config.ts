import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [
        ...configDefaults.exclude,
        '**/.direnv/**',
        '**/.cache/**',
        'e2e/**',
        'src/components/allauth-react/**',
      ],
      root: fileURLToPath(new URL('./', import.meta.url)),
    },
  }),
)
