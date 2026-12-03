import path from 'node:path'

import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // The visuals catalog is shared with the agent (repo-root src/knowledge).
      '@knowledge': path.resolve(__dirname, '../src/knowledge'),
    },
  },
  server: { fs: { allow: ['.', '../src/knowledge'] } },
})
