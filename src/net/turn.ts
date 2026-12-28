// Optional TURN relay for a host browser that peers can't reach directly
// (e.g. AI players inside a VM): `?turn=user:password@localhost:3478`.

/**
 * RTC config for a `?turn=` value in the URL query, or undefined without one.
 * Relay only: direct candidates would never connect in this setup, and offering
 * them makes the other side probe addresses it isn't allowed to reach.
 */
export function turnConfig(search: string): RTCConfiguration | undefined {
  // Links copied from a wrapped terminal line pick up spaces.
  const raw = new URLSearchParams(search).get('turn')?.replace(/\s+/g, '')
  const m = raw?.match(/^([^:@]+):([^@]+)@([^@/?]+:\d+)$/)
  // Only on this machine: a link must not be able to send people's connection through somebody else's server.
  if (!m || !/^(localhost|127\.0\.0\.1):/.test(m[3])) return undefined
  return {
    iceServers: [{ urls: `turn:${m[3]}?transport=tcp`, username: m[1], credential: m[2] }],
    iceTransportPolicy: 'relay',
  }
}
