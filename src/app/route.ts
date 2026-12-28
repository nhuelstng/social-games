// Where a link leads. Everything sits in the URL hash, because GitHub Pages only
// knows one page: nothing = the menu, #/impressum = the menu with the Impressum, #/kart = a game, #/ABCD/kart = a room.
import { type GameId, isGameId } from '../game/registry'
import { CODE_LENGTH, normalizeCode } from './store'

export interface Route {
  code: string | null
  /** With a code: null if an old link doesn't say which game. */
  game: GameId | null
  /** The Impressum is open, over the menu. */
  legal?: true
}

export const MENU: Route = { code: null, game: null }

export function parseRoute(hash: string): Route {
  const [first = '', second = ''] = hash.replace(/^#\/?/, '').split('/')
  if (first === 'impressum') return { ...MENU, legal: true }
  const game = (x: string) => (isGameId(x.toLowerCase()) ? x.toLowerCase() : null)
  // "kart" could also be a room code. Codes are written in capitals, games are not.
  if (!second && game(first) && first !== first.toUpperCase()) return { code: null, game: game(first) }
  const code = normalizeCode(first)
  return code.length === CODE_LENGTH ? { code, game: game(second) } : MENU
}

export const formatRoute = ({ code, game, legal }: Route): string => (legal ? '#/impressum' : code || game ? `#/${[code, game].filter(Boolean).join('/')}` : '')

/** The full address, to send to somebody. */
export function linkTo(route: Route): string {
  const local = new URLSearchParams(location.search).has('local') ? '?local' : ''
  return `${location.origin}${location.pathname}${local}${formatRoute(route)}`
}
