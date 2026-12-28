// Where a link leads. Everything sits in the URL hash, because GitHub Pages only
// knows one page: nothing = the menu, #/impressum = the menu with the Impressum, #/kart = a game, #/ABCD/kart = a room.
import { type GameId, isGameId } from '../game/registry'
import { MARK_LENGTH } from '../net/identity'
import { CODE_LENGTH, normalizeCode } from './store'

export interface Route {
  code: string | null
  /** With a code: null if an old link doesn't say which game. */
  game: GameId | null
  /** With a code: the start of the host's id, so that nobody else in the room can pass for them (net/identity.ts). */
  host?: string
  /** The Impressum is open, over the menu. */
  legal?: true
}

export const MENU: Route = { code: null, game: null }

/** Games whose address reads differently from their id. The id works as well: links from before are out there. */
const PATH: Partial<Record<GameId, string>> = { tatort: 'mord', bavaria: 'kinireich' }
const BY_PATH = new Map(Object.entries(PATH).map(([id, path]) => [path, id as GameId]))

function gameAt(x: string): GameId | null {
  const path = x.toLowerCase()
  return BY_PATH.get(path) ?? (isGameId(path) ? path : null)
}

const isMark = (x: string) => x.length === MARK_LENGTH && /^[0-9a-f]+$/.test(x)

export function parseRoute(hash: string): Route {
  const [first = '', second = '', third = ''] = hash.replace(/^#\/?/, '').split('/')
  if (first === 'impressum') return { ...MENU, legal: true }
  // "kart" could also be a room code. Codes are written in capitals, games are not.
  if (!second && gameAt(first) && first !== first.toUpperCase()) return { code: null, game: gameAt(first) }
  const code = normalizeCode(first)
  return code.length === CODE_LENGTH ? { code, game: gameAt(second), ...(isMark(third) && { host: third }) } : MENU
}

export const formatRoute = ({ code, game, host, legal }: Route): string => (legal ? '#/impressum' : code || game ? `#/${[code, game && (PATH[game] ?? game), code && game && host?.slice(0, MARK_LENGTH)].filter(Boolean).join('/')}` : '')

/** The full address, to send to somebody. */
export function linkTo(route: Route): string {
  const local = new URLSearchParams(location.search).has('local') ? '?local' : ''
  return `${location.origin}${location.pathname}${local}${formatRoute(route)}`
}
