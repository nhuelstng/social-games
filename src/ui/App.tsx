import { useCallback, useEffect, useState } from 'react'
import { closeRoom, enterRoom, hostNewRoom } from '../app/connect'
import { normalizeCode, CODE_LENGTH, saveName, savedName } from '../app/store'
import { type GameId, isGameId } from '../game/registry'
import type { Session } from '../net/session'
import { gameInfo } from './games'
import { Home } from './Home'
import { Menu } from './Menu'
import { useResume } from './hooks'
import { Room } from './Room'

interface Active {
  code: string
  game: GameId | null
  session: Session
}

/** The URL hash holds the room code and game (#/ABCD/schafkopf), so a reload rejoins and links invite. */
function fromHash(): { code: string | null; game: GameId | null } {
  const [raw = '', g] = location.hash.replace(/^#\/?/, '').split('/')
  const code = normalizeCode(raw)
  return { code: code.length === CODE_LENGTH ? code : null, game: isGameId(g) ? g : null }
}
const codeFromHash = () => fromHash().code

function setHash(code: string | null, game: GameId | null = null) {
  const url = `${location.pathname}${location.search}${code ? `#/${code}${game ? `/${game}` : ''}` : ''}`
  history.replaceState(null, '', url)
}

export function App() {
  const [active, setActive] = useState<Active | null>(() => {
    const { code, game } = fromHash()
    const name = savedName()
    return code && name ? { code, game, session: enterRoom(code, name) } : null
  })
  const [invited, setInvited] = useState<string | null>(() => (active ? null : codeFromHash()))
  const [game, setGame] = useState<GameId | null>(() => fromHash().game)
  // The clock menu comes first, unless a link or reload already says where to go.
  const [menu, setMenu] = useState(() => !active && !invited)

  useEffect(() => {
    const onHash = () => {
      const { code, game } = fromHash()
      if (code && code !== active?.code) {
        setInvited(code)
        setGame(game)
        setMenu(false)
      }
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [active])

  // The browser's own bars match the room: wood for the menu and Schafkopf, night for Imposter.
  const night = !menu && (active?.game ?? game) !== 'schafkopf'
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#1a2233' : '#3a2a20')
  }, [night])

  // Automation hook for e2e tests and the agent MCP server (mcp-server/). It only
  // exposes what this player can already see, and sends intents like a tap would.
  useEffect(() => {
    const w = window as unknown as { __sg?: unknown }
    w.__sg = {
      code: active?.code ?? null,
      snapshot: () => active?.session.getSnapshot() ?? null,
      send: (intent: Parameters<Session['send']>[0]) => active?.session.send(intent),
    }
  }, [active])

  // Phones kill connections when the screen locks. When we come back, start
  // fresh: the stable player id puts us right back into our seat.
  const reconnect = useCallback(() => {
    setActive((cur) => {
      if (!cur) return cur
      cur.session.disconnect()
      return { ...cur, session: enterRoom(cur.code, savedName()) }
    })
  }, [])
  useResume(reconnect)

  const create = (name: string) => {
    saveName(name)
    const g = game ?? 'imposter'
    const { code, session } = hostNewRoom(g, name)
    setHash(code, g)
    setActive({ code, game: g, session })
  }

  const join = (code: string, name: string) => {
    saveName(name)
    setHash(code, game)
    setInvited(null)
    setActive({ code, game, session: enterRoom(code, name) })
  }

  const leave = () => {
    if (active) closeRoom(active.code, active.session)
    setHash(null)
    setInvited(null)
    setActive(null)
  }

  if (active) return <Room key={active.code} {...active} onLeave={leave} />
  if (menu) return <Menu onPlay={(g) => (setGame(g.id), setMenu(false))} />
  // key: a new invite link while Home is open must reset the form to that code
  return (
    <Home
      key={invited ?? ''}
      invitedCode={invited}
      game={gameInfo(game ?? (invited ? null : 'imposter'))}
      onCreate={create}
      onJoin={join}
      onBack={() => (setHash(null), setInvited(null), setMenu(true))}
    />
  )
}
