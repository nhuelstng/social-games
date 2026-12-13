import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the app from https://<user>.github.io/social-games/
export default defineConfig({
  base: '/social-games/',
  plugins: [react()],
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
})
