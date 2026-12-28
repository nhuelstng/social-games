import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { licensesFile } from './licenses.ts'
import { pack, readImprint } from './src/app/imprint.ts'

/** The commit this is built from, so that a connection report says which version it is about. */
function version() {
  try {
    return (process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD', { stdio: 'pipe' }).toString()).slice(0, 7)
  } catch {
    return 'unknown'
  }
}

/** From the secrets IMPRESSUM_NAME, IMPRESSUM_ADDRESS (two lines) and IMPRESSUM_MAIL of the repository. */
function imprint() {
  const i = readImprint(process.env)
  // Says what is wrong, never what is in it: build logs are public.
  // Not when testing: that step doesn't get the secrets.
  if (!i && process.env.GITHUB_ACTIONS && !process.env.VITEST) console.log('::warning::No Impressum on the page: IMPRESSUM_NAME or IMPRESSUM_ADDRESS (street, line break, postcode and town) is missing.')
  return i ? pack(i) : ''
}

/**
 * What the page may do, even if somebody got a script into it. GitHub Pages sends no headers, so it is in the page.
 * Relays are many and change, hence any `wss:`. Only in what gets published: the dev server needs scripts in the page.
 */
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' wss:", 'worker-src blob:', "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ')
const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
})

// GitHub Pages serves the app from https://<user>.github.io/social-games/
export default defineConfig({
  base: '/social-games/',
  define: { __VERSION__: JSON.stringify(version()), __IMPRINT__: JSON.stringify(imprint()) },
  plugins: [react(), licensesFile(), csp()],
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
})
