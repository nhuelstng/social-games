import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/** The commit this is built from, so that a connection report says which version it is about. */
function version() {
  try {
    return (process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD', { stdio: 'pipe' }).toString()).slice(0, 7)
  } catch {
    return 'unknown'
  }
}

// GitHub Pages serves the app from https://<user>.github.io/social-games/
export default defineConfig({
  base: '/social-games/',
  define: { __VERSION__: JSON.stringify(version()) },
  plugins: [react()],
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
})
