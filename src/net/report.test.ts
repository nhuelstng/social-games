import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { candidateKind, connectionReport, reportDetour, startReport, WatchedPeerConnection } from './report'

class FakePc extends EventTarget {
  iceConnectionState = 'new'
  remoteDescription = { sdp: 'v=0\r\na=candidate:1 1 udp 1 203.0.113.9 5000 typ srflx raddr 10.0.0.2 rport 9\r\na=candidate:2 1 udp 1 1b2c-77.local 5001 typ host\r\n' }
  getStats = async () => new Map()
  to(state: string) {
    this.iceConnectionState = state
    this.dispatchEvent(new Event('iceconnectionstatechange'))
  }
  candidate(candidate: string) {
    this.dispatchEvent(Object.assign(new Event('icecandidate'), { candidate: { candidate } }))
  }
}
beforeEach(() => {
  vi.stubGlobal('RTCPeerConnection', FakePc)
  vi.stubGlobal('navigator', { userAgent: 'Test', onLine: true })
})
afterEach(() => vi.unstubAllGlobals())
const report = () => connectionReport({ status: 'connecting', signaling: { open: 3, all: 5 } })

it('names the kind of a route', () => {
  expect(candidateKind('candidate:1 1 udp 1 192.168.1.7 5 typ host')).toBe('local udp IPv4')
  expect(candidateKind('a=candidate:1 1 UDP 1 ab-cd.local 5 typ host')).toBe('local udp hidden')
  expect(candidateKind('candidate:1 1 tcp 1 fe80::1 9 typ host tcptype active')).toBe('local tcp IPv6')
  expect(candidateKind('')).toBeNull()
})

it('tells how each attempt went, without any address', () => {
  startReport('guest')
  const pc = new WatchedPeerConnection() as unknown as FakePc
  new WatchedPeerConnection() // prepared, never used
  pc.candidate('candidate:1 1 udp 1 192.168.1.7 5 typ host')
  pc.candidate('candidate:2 1 udp 1 fe80::abcd 5 typ host')
  pc.to('checking')
  pc.to('failed')
  reportDetour.opened()
  reportDetour.relay('wss://a.example', 'open')
  reportDetour.relay('wss://b.example', 'closed')
  const r = report()
  expect(r).toContain('1 tried')
  expect(r).toMatch(/checking \(.* > failed/)
  expect(r).toContain('mine: 1 local udp IPv4, 1 local udp IPv6; theirs: 1 public udp IPv4, 1 local udp hidden')
  expect(r).toContain('1 of 2 relays open (b.example closed)')
  expect(r).not.toMatch(/192\.168|203\.0|10\.0\.0|abcd|1b2c/)
})

it('mentions lookup errors only when no public address was found', () => {
  startReport('guest')
  expect(report()).toContain('(STUN): not looked up yet')
  const pc = new WatchedPeerConnection() as unknown as FakePc
  pc.dispatchEvent(Object.assign(new Event('icecandidateerror'), { url: 'stun:a.example:1', errorCode: 701 }))
  pc.candidate('candidate:1 1 udp 1 ab-cd.local 5 typ host')
  expect(report()).toContain('(STUN): not found, errors: 701 from a.example:1 x1')
  pc.candidate('candidate:2 1 udp 1 203.0.113.9 5 typ srflx raddr 0.0.0.0 rport 0')
  expect(report()).toMatch(/\(STUN\): found$/m)
})

it('counts an attempt as soon as the other side has answered', () => {
  startReport('guest')
  new (WatchedPeerConnection as unknown as typeof FakePc)().dispatchEvent(new Event('signalingstatechange'))
  expect(report()).toMatch(/1 tried\n {2}1\. not started/)
})

it('starts afresh with every room', () => {
  startReport('host')
  expect(report()).toContain('nobody to connect to was found')
  expect(report()).toContain('Detour: not used')
})
