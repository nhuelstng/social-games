// Binary packets for the fast lane. A snapshot is the complete state of the
// race, so any single one is enough to join, rejoin or recover from loss.

export interface KartNet {
  /** Race time of this sample, ms. */
  t: number
  x: number
  y: number
  z: number
  dir: number
  slip: number
  v: number
  steer: number
  drift: -1 | 0 | 1
  boosting: boolean
  spinning: boolean
  air: boolean
  /** Falling, or on the hook. */
  hung: boolean
  tier: number
  lap: number
  s: number
  /** Changes whenever the host takes the wheel; see HostRace. */
  epoch: number
}
export interface SlotNet extends KartNet {
  /** Index into ITEMS, or -1. */
  item: number
  uses: number
  rolling: boolean
  hostDriven: boolean
  flowers: number
  /** Seconds left. */
  foam: number
  star: number
  /** Has a dachshund on board. */
  guard: boolean
}
export interface ShotNet {
  id: number
  type: number
  x: number
  y: number
  z: number
  yaw: number
}
export interface Snapshot {
  t: number
  /** Which boxes and flowers are out (picked up a moment ago). */
  boxes: boolean[]
  flowers: boolean[]
  slots: SlotNet[]
  shots: ShotNet[]
}
export const PKT = { kart: 1, snapshot: 2, ping: 3, pong: 4 } as const
export const MAX_SHOTS = 32

const KART_BYTES = 24
const clampI = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x)))

function putKart(d: DataView, o: number, k: KartNet, len: number) {
  d.setUint32(o, clampI(k.t + 60_000, 0, 0xffffffff)) // times on the grid are negative
  d.setInt16(o + 4, clampI(k.x * 100, -32768, 32767))
  d.setInt16(o + 6, clampI(k.y * 100, -32768, 32767))
  d.setInt16(o + 8, clampI(k.z * 100, -32768, 32767))
  d.setInt16(o + 10, clampI((k.dir / Math.PI) * 32767, -32767, 32767))
  d.setInt16(o + 12, clampI(k.v * 500, -32768, 32767))
  d.setUint16(o + 14, clampI((k.s / len) * 65535, 0, 65535))
  d.setInt8(o + 16, clampI((k.slip / Math.PI) * 127, -127, 127))
  d.setInt8(o + 17, clampI(k.steer * 127, -127, 127))
  d.setUint8(o + 18, (k.drift + 1) | (k.boosting ? 4 : 0) | (k.spinning ? 8 : 0) | (k.air ? 16 : 0) | (clampI(k.tier, 0, 3) << 5) | (k.hung ? 128 : 0))
  d.setInt8(o + 19, clampI(k.lap, -128, 127))
  d.setUint8(o + 20, k.epoch & 255)
}
function getKart(d: DataView, o: number, len: number): KartNet {
  const f = d.getUint8(o + 18)
  return {
    t: d.getUint32(o) - 60_000,
    x: d.getInt16(o + 4) / 100,
    y: d.getInt16(o + 6) / 100,
    z: d.getInt16(o + 8) / 100,
    dir: (d.getInt16(o + 10) / 32767) * Math.PI,
    v: d.getInt16(o + 12) / 500,
    s: (d.getUint16(o + 14) / 65535) * len * 0.99999,
    slip: (d.getInt8(o + 16) / 127) * Math.PI,
    steer: d.getInt8(o + 17) / 127,
    drift: (Math.min(2, f & 3) - 1) as -1 | 0 | 1,
    boosting: !!(f & 4),
    spinning: !!(f & 8),
    air: !!(f & 16),
    tier: (f >> 5) & 3,
    hung: !!(f & 128),
    lap: d.getInt8(o + 19),
    epoch: d.getUint8(o + 20),
  }
}

/** `racer` tells the karts of one device apart. */
export function encodeKart(race: number, racer: number, k: KartNet, len: number): Uint8Array {
  const b = new Uint8Array(3 + KART_BYTES), d = new DataView(b.buffer)
  b[0] = PKT.kart
  b[1] = race & 255
  putKart(d, 2, k, len)
  b[2 + KART_BYTES] = racer
  return b
}
/** null for anything that isn't a well-formed packet of this race. */
export function decodeKart(b: Uint8Array, race: number, len: number): (KartNet & { racer: number }) | null {
  if (b.length !== 3 + KART_BYTES || b[0] !== PKT.kart || b[1] !== (race & 255)) return null
  return { ...getKart(new DataView(b.buffer, b.byteOffset, b.byteLength), 2, len), racer: b[2 + KART_BYTES] }
}

const SLOT = KART_BYTES + 5
const SHOT = 9
const bits = (n: number) => Math.ceil(n / 8)

export function encodeSnapshot(race: number, s: Snapshot, len: number): Uint8Array {
  const shots = s.shots.slice(-MAX_SHOTS)
  const head = 2 + 4 + 4 + bits(s.boxes.length) + bits(s.flowers.length)
  const b = new Uint8Array(head + s.slots.length * SLOT + shots.length * SHOT), d = new DataView(b.buffer)
  b[0] = PKT.snapshot
  b[1] = race & 255
  d.setUint32(2, clampI(s.t + 60_000, 0, 0xffffffff))
  b[6] = s.boxes.length
  b[7] = s.flowers.length
  b[8] = s.slots.length
  b[9] = shots.length
  let o = 10
  for (const list of [s.boxes, s.flowers]) {
    list.forEach((v, i) => v && (b[o + (i >> 3)] |= 1 << (i & 7)))
    o += bits(list.length)
  }
  for (const k of s.slots) {
    putKart(d, o, k, len)
    const q = o + KART_BYTES
    b[q] = k.item + 1
    b[q + 1] = (k.uses & 15) | (k.rolling ? 16 : 0) | (k.hostDriven ? 32 : 0) | (k.guard ? 64 : 0)
    b[q + 2] = clampI(k.flowers, 0, 255)
    b[q + 3] = clampI(k.foam * 10, 0, 255)
    b[q + 4] = clampI(k.star * 10, 0, 255)
    o += SLOT
  }
  for (const h of shots) {
    b[o] = h.id & 255
    b[o + 1] = h.type
    d.setInt16(o + 2, clampI(h.x * 100, -32768, 32767))
    d.setInt16(o + 4, clampI(h.y * 100, -32768, 32767))
    d.setInt16(o + 6, clampI(h.z * 100, -32768, 32767))
    d.setInt8(o + 8, clampI((h.yaw / Math.PI) * 127, -127, 127))
    o += SHOT
  }
  return b
}

export function decodeSnapshot(b: Uint8Array, race: number, len: number): Snapshot | null {
  if (b.length < 10 || b[0] !== PKT.snapshot || b[1] !== (race & 255)) return null
  const [nb, nf, ns, nh] = [b[6], b[7], b[8], b[9]]
  if (b.length !== 10 + bits(nb) + bits(nf) + ns * SLOT + nh * SHOT) return null
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let o = 10
  const list = (n: number) => {
    const out = Array.from({ length: n }, (_, i) => !!(b[o + (i >> 3)] & (1 << (i & 7))))
    o += bits(n)
    return out
  }
  const boxes = list(nb), flowers = list(nf)
  const slots = Array.from({ length: ns }, () => {
    const q = o + KART_BYTES, k = getKart(d, o, len)
    o += SLOT
    return { ...k, item: b[q] - 1, uses: b[q + 1] & 15, rolling: !!(b[q + 1] & 16), hostDriven: !!(b[q + 1] & 32), flowers: b[q + 2], foam: b[q + 3] / 10, star: b[q + 4] / 10, guard: !!(b[q + 1] & 64) }
  })
  const shots = Array.from({ length: nh }, () => {
    const h = { id: b[o], type: b[o + 1], x: d.getInt16(o + 2) / 100, y: d.getInt16(o + 4) / 100, z: d.getInt16(o + 6) / 100, yaw: (d.getInt8(o + 8) / 127) * Math.PI }
    o += SHOT
    return h
  })
  return { t: d.getUint32(2) - 60_000, boxes, flowers, slots, shots }
}

export function encodePing(type: 3 | 4, id: number, t: number): Uint8Array {
  const b = new Uint8Array(10), d = new DataView(b.buffer)
  b[0] = type
  b[1] = id & 255
  d.setFloat64(2, t)
  return b
}
export function decodePing(b: Uint8Array): { type: 3 | 4; id: number; t: number } | null {
  if (b.length !== 10 || (b[0] !== PKT.ping && b[0] !== PKT.pong)) return null
  return { type: b[0], id: b[1], t: new DataView(b.buffer, b.byteOffset, b.byteLength).getFloat64(2) }
}
