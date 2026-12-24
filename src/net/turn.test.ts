import { describe, expect, it } from 'vitest'
import { turnConfig } from './turn'

describe('turnConfig', () => {
  it('is off for normal players', () => {
    expect(turnConfig('')).toBeUndefined()
    expect(turnConfig('?local')).toBeUndefined()
  })

  it('ignores values without credentials or port', () => {
    expect(turnConfig('?turn=localhost:3478')).toBeUndefined()
    expect(turnConfig('?turn=sg:pw@localhost')).toBeUndefined()
  })

  it('uses only the relay, over TCP', () => {
    expect(turnConfig('?turn=sg:pw@localhost:3478')).toEqual({
      iceServers: [{ urls: 'turn:localhost:3478?transport=tcp', username: 'sg', credential: 'pw' }],
      iceTransportPolicy: 'relay',
    })
  })

  it('survives spaces from a wrapped terminal link', () => {
    expect(turnConfig('?turn=sg:pw@localhost:3%20%20478')).toEqual(turnConfig('?turn=sg:pw@localhost:3478'))
  })
})
