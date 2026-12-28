import { useCallback, useEffect, useState } from 'react'
import { t } from '../lang'
import { closeRoom, enterRoom, hostNewRoom } from '../app/connect'
import { formatRoute, MENU, parseRoute, type Route } from '../app/route'
import { saveName, savedName } from '../app/store'
import type { GameId } from '../game/registry'
import type { Session } from '../net/session'
import { gameInfo } from './games'
import { Home } from './Home'
import { LegalSheet } from './Legal'
import { Menu } from './Menu'
import { useResume } from './hooks'
import { Room } from './Room'

interface Active {
  code: string
  game: GameId | null
  host?: string
  session: Session
}

/** Whoever has played before walks straight into the room; everybody else is asked for a name first. */
function enter({ code, game, host }: Route): Active | null {
  const name = savedName()
  return code && name ? { code, game, host, session: enterRoom(code, name, host) } : null
}

/** What is on the screen follows from the address (see route.ts), so reloads, links and the back button all agree. */
export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const [active, setActive] = useState(() => enter(route))
  const game = gameInfo(route.game)

  const go = (to: Route, how: 'pushState' | 'replaceState' = 'replaceState') => {
    history[how](null, '', location.pathname + location.search + formatRoute(to))
    setRoute(to)
  }

  // The back button, or another link in the same tab. The room we came from stays open for a way back.
  useEffect(() => {
    const onHash = () => {
      const to = parseRoute(location.hash)
      setRoute(to)
      if (active && to.code === active.code) return
      active?.session.disconnect()
      setActive(enter(to))
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [active])

  useEffect(() => {
    document.title = game ? `${game.name} · ${t('Social games')}` : t('Social games')
  }, [game])

  // The browser's own bars match the room: wood for the menu and Schafkopf.
  const menu = !active && !route.code && !game
  const wood = menu || (active?.game ?? route.game) === 'schafkopf'
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', wood ? '#3a2a20' : '#1a2233')
  }, [wood])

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
      return { ...cur, session: enterRoom(cur.code, savedName(), cur.host) }
    })
  }, [])
  useResume(reconnect)

  const create = (name: string) => {
    saveName(name)
    const g = route.game ?? 'imposter'
    const { code, session } = hostNewRoom(g, name)
    go({ code, game: g })
    setActive({ code, game: g, session })
  }

  const join = (code: string, name: string) => {
    saveName(name)
    const to: Route = { code, game: route.game, ...(code === route.code && route.host && { host: route.host }) }
    go(to)
    setActive(enter(to))
  }

  const leave = () => {
    if (!active) return
    const played = active.session.getSnapshot().view?.game ?? active.game
    closeRoom(active.code, active.session)
    go({ code: null, game: played })
    setActive(null)
  }

  if (active) return <Room key={active.code} {...active} onLeave={leave} />
  if (menu)
    return (
      <>
        <Menu onPlay={(g) => go({ code: null, game: g.id }, 'pushState')} />
        {route.legal && <LegalSheet onClose={() => go(MENU)} />}
      </>
    )
  // key: a new link while Home is open must reset the form to it
  return (
    <Home
      key={formatRoute(route)}
      invitedCode={route.code}
      game={game}
      onCreate={create}
      onJoin={join}
      onBack={() => go(MENU)}
    />
  )
}
