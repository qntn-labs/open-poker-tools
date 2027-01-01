import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      plugins: ['./src/wake.ts'],
      compressPublicAssets: { brotli: true, gzip: true },
      routeRules: {
        '/**': {
          headers: {
            'content-security-policy':
              "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
            'referrer-policy': 'strict-origin-when-cross-origin',
            'strict-transport-security': 'max-age=31536000',
            'x-content-type-options': 'nosniff',
            'x-frame-options': 'DENY',
          },
        },
      },
    }),
    viteReact(),
  ],
})
