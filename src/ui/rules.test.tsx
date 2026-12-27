import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { GAME_IDS } from '../game/registry'

// Pictures come with modules that look at the address and at what this device remembers.
vi.hoisted(() => {
  vi.stubGlobal('location', { search: '', hash: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
})

const found = import.meta.glob<{ Rules: ComponentType }>('./*/rules.tsx', { eager: true })

it.each(GAME_IDS)('%s: its page can explain it before there is a room', (id) => {
  const Rules = found[`./${id}/rules.tsx`]?.Rules
  expect(Rules, `src/ui/${id}/rules.tsx has to export Rules`).toBeTypeOf('function')
  const text = renderToStaticMarkup(<Rules />)
  expect(text.length).toBeGreaterThan(400)
  expect(text).not.toMatch(/undefined|NaN|\[object/)
})
