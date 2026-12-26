import { createGameRoom, type GameId } from '../game/registry'
import { broadcastTransport } from '../net/broadcast'
import { withDetour } from '../net/detour'
import { nostrBoard, relayTransport } from '../net/relay'
import { connectionReport, startReport } from '../net/report'
import { ClientSession, HostSession, type Session } from '../net/session'
import type { Transport } from '../net/transport'
import { signaling, trysteroTransport } from '../net/trystero'
import { forgetHost, LOCAL_MODE, loadHost, newCode, playerId, randomId, saveHost } from './store'

function transport(code: string, host: boolean): Transport {
  if (LOCAL_MODE) return broadcastTransport(code)
  startReport(host ? 'host' : 'guest')
  return withDetour(trysteroTransport(code), () => relayTransport(nostrBoard(code), host), host)
}

/** Whether this device can reach the service that introduces phones to each other. */
export function canReachSignaling(): boolean {
  return LOCAL_MODE || signaling().open > 0
}

/** What a player can send along when joining doesn't work. */
export const connectionDetails = (status: string, detour = false) => connectionReport({ status, detour, signaling: signaling() })

export function hostNewRoom(game: GameId, name: string): { code: string; session: Session } {
  const code = newCode()
  const me = playerId()
  const state = createGameRoom(game, code, me, name)
  const epoch = randomId(8)
  saveHost(state, epoch)
  return { code, session: new HostSession(transport(code, true), { me, state, epoch, save: saveHost }) as Session }
}

/** Join a room by code. If this device created it, resume as host. */
export function enterRoom(code: string, name: string): Session {
  const me = playerId()
  const saved = loadHost(code)
  if (saved && saved.state.hostId === me) {
    return new HostSession(transport(code, true), { me, state: saved.state, epoch: saved.epoch, save: saveHost }) as Session
  }
  return new ClientSession(transport(code, false), { me, name }) as Session
}

export function closeRoom(code: string, session: Session) {
  if (session.isHost) forgetHost(code)
  session.leave()
}
