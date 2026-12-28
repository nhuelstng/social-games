import { describe, expect, it } from 'vitest'
import { licenses, shipped } from '../../licenses.ts'
import pkg from '../../package.json'

describe('licences', () => {
  const root = new URL('../..', import.meta.url).pathname, text = licenses(root)

  it('come with everything the page is built with', () => {
    const names = shipped(root).map(([path]) => path.replace(/^.*node_modules\//, ''))
    expect(names).toEqual(expect.arrayContaining(Object.keys(pkg.dependencies)))
    expect(names).not.toContain('vitest')
    for (const [path, version] of shipped(root)) expect(text).toContain(`\n${path.replace(/^.*node_modules\//, '')} ${version}\n`)
  })

  it('are the texts themselves, fonts as well as code', () => {
    expect(text).toContain('SIL OPEN FONT LICENSE')
    expect(text).toMatch(/Permission is hereby granted, free of charge/)
    expect(text).toContain('Copyright')
  })
})
