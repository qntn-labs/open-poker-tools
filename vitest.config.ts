import viteReact from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

const integration = '**/*.integration.test.ts'

// Separate from vite.config.ts: the Start and Nitro plugins do not run in Vitest.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [viteReact()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: [...configDefaults.exclude, integration],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: [`src/${integration}`],
          // Each worker gets its own copy of the migrated database.
          globalSetup: './src/test/global-setup.ts',
          setupFiles: './src/test/worker-setup.ts',
          pool: 'forks',
          sequence: { groupOrder: 1 },
          maxWorkers: 4,
        },
      },
    ],
  },
})
