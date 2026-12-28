import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('location', { search: '?local', origin: 'https://x.test', pathname: '/social-games/' })
vi.stubGlobal('sessionStorage', {})
vi.stubGlobal('localStorage', {})
const { formatRoute, linkTo, MENU, parseRoute } = await import('./route')
const { GAME_IDS } = await import('../game/registry')

describe('links', () => {
  it('lead to every game, and to a room of every game', () => {
    for (const game of GAME_IDS) {
      expect(parseRoute(`#/${game}`)).toEqual({ code: null, game })
      expect(parseRoute(`#/${game}/`)).toEqual({ code: null, game })
      expect(parseRoute(`#/ABCD/${game}`)).toEqual({ code: 'ABCD', game })
      for (const code of [null, 'ABCD']) expect(parseRoute(formatRoute({ code, game }))).toEqual({ code, game })
    }
  })

  it('tell a room called KART from the kart race', () => {
    expect(parseRoute('#/KART')).toEqual({ code: 'KART', game: null })
    expect(parseRoute('#/KART/kart')).toEqual({ code: 'KART', game: 'kart' })
    expect(parseRoute('#/kart/kart')).toEqual({ code: 'KART', game: 'kart' })
    expect(parseRoute('#/Kart')).toEqual({ code: null, game: 'kart' })
  })

  it('of renamed games carry the new name, and the old ones still work', () => {
    for (const [id, path] of [['tatort', 'mord'], ['bavaria', 'kinireich']] as const) {
      expect(formatRoute({ code: null, game: id })).toBe(`#/${path}`)
      expect(formatRoute({ code: 'ABCD', game: id })).toBe(`#/ABCD/${path}`)
      for (const x of [id, path]) expect(parseRoute(`#/ABCD/${x}`)).toEqual({ code: 'ABCD', game: id })
    }
    expect(parseRoute('#/MORD')).toEqual({ code: 'MORD', game: null })
    expect(parseRoute('#/MORD/mord')).toEqual({ code: 'MORD', game: 'tatort' })
  })

  it('to a room say who its host is, and work without', () => {
    const host = 'a1'.repeat(8), whole = host + 'b2'.repeat(24)
    expect(formatRoute({ code: 'ABCD', game: 'kart', host: whole })).toBe(`#/ABCD/kart/${host}`)
    expect(parseRoute(`#/ABCD/kart/${host}`)).toEqual({ code: 'ABCD', game: 'kart', host })
    for (const x of ['', 'a1', 'zz'.repeat(8), whole]) expect(parseRoute(`#/ABCD/kart/${x}`)).toEqual({ code: 'ABCD', game: 'kart' })
  })

  it('without a game still work, and nonsense leads to the menu', () => {
    expect(parseRoute('#/ABCD')).toEqual({ code: 'ABCD', game: null })
    expect(parseRoute('#/ABCD/halma')).toEqual({ code: 'ABCD', game: null })
    for (const h of ['', '#', '#/', '#/abc', '#/a1']) expect(parseRoute(h)).toEqual(MENU)
    expect(formatRoute(MENU)).toBe('')
  })

  it('lead to the Impressum, but a room can be called IMPR', () => {
    expect(parseRoute('#/impressum')).toEqual({ ...MENU, legal: true })
    expect(formatRoute(parseRoute('#/impressum'))).toBe('#/impressum')
    expect(parseRoute('#/IMPR')).toEqual({ code: 'IMPR', game: null })
  })

  it('keep the test mode', () => {
    expect(linkTo({ code: null, game: 'kart' })).toBe('https://x.test/social-games/?local#/kart')
  })
})
