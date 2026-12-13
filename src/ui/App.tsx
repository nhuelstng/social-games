import { useCallback, useEffect, useState } from 'react'
import { closeRoom, enterRoom, hostNewRoom } from '../app/connect'
import { normalizeCode, CODE_LENGTH, saveName, savedName } from '../app/store'
import type { Session } from '../net/session'
import { Home } from './Home'
import { Menu } from './Menu'
import { useResume } from './hooks'
import { Room } from './Room'

interface Active {
  code: string
  session: Session
}

/** The URL hash holds the room code (#/ABCD), so a reload rejoins and links invite. */
function codeFromHash(): string | null {
  const code = normalizeCode(location.hash.replace(/^#\/?/, ''))
  return code.length === CODE_LENGTH ? code : null
}

function setHash(code: string | null) {
  const url = `${location.pathname}${location.search}${code ? `#/${code}` : ''}`
  history.replaceState(null, '', url)
}

export function App() {
  const [active, setActive] = useState<Active | null>(() => {
    const code = codeFromHash()
    const name = savedName()
    return code && name ? { code, session: enterRoom(code, name) } : null
  })
  const [invited, setInvited] = useState<string | null>(() => (active ? null : codeFromHash()))
  // The clock menu comes first, unless a link or reload already says where to go.
  const [menu, setMenu] = useState(() => !active && !invited)

  useEffect(() => {
    const onHash = () => {
      const code = codeFromHash()
      if (code && code !== active?.code) {
        setInvited(code)
        setMenu(false)
      }
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [active])

  // Phones kill connections when the screen locks. When we come back, start
  // fresh: the stable player id puts us right back into our seat.
  const reconnect = useCallback(() => {
    setActive((cur) => {
      if (!cur) return cur
      cur.session.disconnect()
      return { code: cur.code, session: enterRoom(cur.code, savedName()) }
    })
  }, [])
  useResume(reconnect)

  const create = (name: string) => {
    saveName(name)
    const { code, session } = hostNewRoom(name)
    setHash(code)
    setActive({ code, session })
  }

  const join = (code: string, name: string) => {
    saveName(name)
    setHash(code)
    setInvited(null)
    setActive({ code, session: enterRoom(code, name) })
  }

  const leave = () => {
    if (active) closeRoom(active.code, active.session)
    setHash(null)
    setInvited(null)
    setActive(null)
  }

  if (active) return <Room key={active.code} {...active} onLeave={leave} />
  if (menu) return <Menu onPlay={() => setMenu(false)} />
  // key: a new invite link while Home is open must reset the form to that code
  return (
    <Home
      key={invited ?? ''}
      invitedCode={invited}
      onCreate={create}
      onJoin={join}
      onBack={() => (setHash(null), setInvited(null), setMenu(true))}
    />
  )
}
