// The licence texts of everything that comes with the page: MIT, ISC and OFL allow its use
// as long as the text travels along. Written to `licenses.txt` next to the page.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const FILE = 'licenses.txt'

/** Every package that isn't only for development, `node_modules/…` → version. */
export function shipped(root: string): [path: string, version: string][] {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as { packages: Record<string, { version: string; dev?: boolean; optional?: boolean }> }
  return Object.entries(lock.packages).flatMap(([path, p]) => (path && !p.dev && !p.optional ? [[path, p.version]] : []))
}

/** Throws if one has no licence text: then somebody has to look before it goes out. */
export function licenses(root: string): string {
  const parts = shipped(root).map(([path, version]) => {
    const dir = join(root, path), name = path.replace(/^.*node_modules\//, '')
    const files = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f)).sort()
    if (!files.length) throw new Error(`${name} has no licence text`)
    return `${name} ${version}\n\n${files.map((f) => readFileSync(join(dir, f), 'utf8').trim()).join('\n\n')}`
  })
  return ['This page is built with the following fonts and software.', ...parts].join(`\n\n${'-'.repeat(80)}\n\n`) + '\n'
}

export function licensesFile(root = import.meta.dirname): Plugin {
  return {
    name: 'licenses',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: FILE, source: licenses(root) })
    },
    configureServer(server) {
      server.middlewares.use(`${server.config.base}${FILE}`, (_, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(licenses(root))
      })
    },
  }
}
