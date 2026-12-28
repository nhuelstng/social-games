import { createGameRoom, type GameId } from '../game/registry'
import { broadcastTransport } from '../net/broadcast'
import { withDetour } from '../net/detour'
import { type Identity, type Trust, withIdentity } from '../net/identity'
import { nostrBoard, relayTransport } from '../net/relay'
import { connectionReport, startReport } from '../net/report'
import { ClientSession, HostSession, type Session } from '../net/session'
import type { Transport } from '../net/transport'
import { signaling, trysteroTransport } from '../net/trystero'
import { forgetHost, identity, knownHost, LOCAL_MODE, loadHost, newCode, randomId, rememberHost, saveHost } from './store'

function transport(code: string, me: Identity, host: boolean, trust?: Trust): Transport {
  const o = { me, code, host, trust }
  if (LOCAL_MODE) return withIdentity(broadcastTransport(code), o)
  startReport(host ? 'host' : 'guest')
  return withDetour(withIdentity(trysteroTransport(code, host), o), () => withIdentity(relayTransport(nostrBoard(code), host), o), host)
}

/** Whether this device can reach the service that introduces phones to each other. */
export function canReachSignaling(): boolean {
  return LOCAL_MODE || signaling().open > 0
}

/** What a player can send along when joining doesn't work. */
export const connectionDetails = (status: string, detour = false) => connectionReport({ status, detour, signaling: signaling() })

export function hostNewRoom(game: GameId, name: string): { code: string; session: Session } {
  const code = newCode()
  const me = identity(code)
  const state = createGameRoom(game, code, me.id, name)
  const epoch = randomId(8)
  saveHost(state, epoch)
  return { code, session: new HostSession(transport(code, me, true), { me: me.id, state, epoch, save: saveHost }) as Session }
}

/** Join a room by code. If this device created it, resume as host. `mark`: the start of the host's id, from the link. */
export function enterRoom(code: string, name: string, mark?: string): Session {
  const me = identity(code)
  const saved = loadHost(code)
  if (saved && saved.state.hostId === me.id) {
    return new HostSession(transport(code, me, true), { me: me.id, state: saved.state, epoch: saved.epoch, door: saved.door, save: saveHost }) as Session
  }
  // The link knows best; whoever typed in the code sticks to the host they have met.
  const trust: Trust = { host: mark ?? knownHost(code), found: (id) => rememberHost(code, id) }
  return new ClientSession(transport(code, me, false, trust), { me: me.id, name }) as Session
}

export function closeRoom(code: string, session: Session) {
  forgetHost(code)
  session.leave()
}
