import { describe, expect, it } from 'vitest'
import { directFrom, judge } from './probe'

const host = 'candidate:1 1 udp 2113937151 3f0c.local 50000 typ host generation 0'
const pub = (ip: string, port: number, inner = '0.0.0.0', rport = 0) => `candidate:2 1 udp 1677729535 ${ip} ${port} typ srflx raddr ${inner} rport ${rport} generation 0`

describe('what STUN servers saw', () => {
  it('nothing: no way in', () => {
    expect(directFrom([])).toBe('none')
    expect(directFrom([host, 'candidate:3 1 tcp 1518280447 3f0c.local 9 typ host tcptype active'])).toBe('none')
  })
  it('the same address for all of them, listed once or several times', () => {
    expect(directFrom([host, pub('203.0.113.5', 50000)])).toBe('open')
    expect(directFrom([pub('203.0.113.5', 50000), pub('203.0.113.5', 50000)])).toBe('open')
  })
  it('a new port for each: a strict router', () => {
    expect(directFrom([pub('203.0.113.5', 50000), pub('203.0.113.5', 50817)])).toBe('strict')
    expect(directFrom([pub('203.0.113.5', 50000), pub('203.0.113.6', 50000)])).toBe('strict')
  })
  it('two ways out are not one strict router, and one good way is enough', () => {
    expect(directFrom([pub('203.0.113.5', 50000, '192.168.1.2', 4000), pub('198.51.100.7', 61000, '10.0.0.3', 4001)])).toBe('open')
    expect(directFrom([pub('203.0.113.5', 1, '192.168.1.2', 4000), pub('203.0.113.5', 2, '192.168.1.2', 4000), pub('198.51.100.7', 3, '10.0.0.3', 4001)])).toBe('open')
    expect(directFrom([pub('203.0.113.5', 50000), pub('2001:db8::7', 50000)])).toBe('open')
  })
})

it('without relays nobody finds anybody, however good the line is', () => {
  expect(judge({ online: true, relays: 0, direct: 'open' })).toBe('blocked')
  expect(judge({ online: false, relays: 0, direct: 'none' })).toBe('offline')
  expect(judge({ online: true, relays: 1, direct: 'open' })).toBe('good')
  expect(judge({ online: true, relays: 1, direct: 'strict' })).toBe('strict')
  expect(judge({ online: true, relays: 1, direct: 'none' })).toBe('detour')
})
