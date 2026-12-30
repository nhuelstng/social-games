import type { RaceEvent } from './sim'
import { ITEMS, itemIndex, type ItemId } from './catalog'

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
  /** On the Radi. */
  ride: boolean
  /** Nothing heard from the player for a moment: this is where the host thinks they are. */
  guessed: boolean
  /** The last tap on the item button that has got through; see Driver.taps. */
  tapped: number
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
  /** What happened within the last second or so, over and over: whoever misses one packet reads it in the next. */
  news: News[]
}
/** `id` tells whether you have heard it already, `t` is the race time it happened. */
export type News = RaceEvent & { id: number; t0: number }
export const PKT = { kart: 1, snapshot: 2, ping: 3, pong: 4 } as const
export const MAX_SHOTS = 32
export const MAX_NEWS = 16

const KART_BYTES = 21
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
export function encodeKart(race: number, racer: number, k: KartNet, len: number, tap = 0): Uint8Array {
  const b = new Uint8Array(4 + KART_BYTES), d = new DataView(b.buffer)
  b[0] = PKT.kart
  b[1] = race & 255
  putKart(d, 2, k, len)
  b[2 + KART_BYTES] = racer
  b[3 + KART_BYTES] = tap
  return b
}
/** null for anything that isn't a well-formed packet of this race. */
export function decodeKart(b: Uint8Array, race: number, len: number): (KartNet & { racer: number; tap: number }) | null {
  if (b.length !== 4 + KART_BYTES || b[0] !== PKT.kart || b[1] !== (race & 255)) return null
  return { ...getKart(new DataView(b.buffer, b.byteOffset, b.byteLength), 2, len), racer: b[2 + KART_BYTES], tap: b[3 + KART_BYTES] }
}

const SLOT = KART_BYTES + 6
const SHOT = 9
const NEWS = 7
const KINDS = ['hit', 'use', 'guard', 'pull', 'snatch'] as const
/** Cows are no item, but they hit all the same. */
const COW = 255
const bits = (n: number) => Math.ceil(n / 8)

export function encodeSnapshot(race: number, s: Snapshot, len: number): Uint8Array {
  const shots = s.shots.slice(-MAX_SHOTS), news = s.news.slice(-MAX_NEWS)
  const head = 2 + 4 + 5 + bits(s.boxes.length) + bits(s.flowers.length)
  const b = new Uint8Array(head + s.slots.length * SLOT + shots.length * SHOT + news.length * NEWS), d = new DataView(b.buffer)
  b[0] = PKT.snapshot
  b[1] = race & 255
  d.setUint32(2, clampI(s.t + 60_000, 0, 0xffffffff))
  b[6] = s.boxes.length
  b[7] = s.flowers.length
  b[8] = s.slots.length
  b[9] = shots.length
  b[10] = news.length
  let o = 11
  for (const list of [s.boxes, s.flowers]) {
    list.forEach((v, i) => v && (b[o + (i >> 3)] |= 1 << (i & 7)))
    o += bits(list.length)
  }
  for (const k of s.slots) {
    putKart(d, o, k, len)
    const q = o + KART_BYTES
    b[q] = k.item + 1
    b[q + 1] = (k.uses & 7) | (k.ride ? 8 : 0) | (k.rolling ? 16 : 0) | (k.hostDriven ? 32 : 0) | (k.guard ? 64 : 0) | (k.guessed ? 128 : 0)
    b[q + 2] = clampI(k.flowers, 0, 255)
    b[q + 3] = clampI(k.foam * 10, 0, 255)
    b[q + 4] = clampI(k.star * 10, 0, 255)
    b[q + 5] = k.tapped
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
  for (const e of news) {
    d.setUint16(o, e.id)
    b[o + 2] = clampI((s.t - e.t0) / 10, 0, 255)
    b[o + 3] = KINDS.indexOf(e.t)
    d.setInt8(o + 4, e.r)
    d.setInt8(o + 5, 'by' in e ? e.by : -1)
    b[o + 6] = e.t === 'hit' ? (e.kind === 'cow' ? COW : itemIndex(e.kind)) : e.t === 'use' || e.t === 'snatch' ? itemIndex(e.item) : 0
    o += NEWS
  }
  return b
}

export function decodeSnapshot(b: Uint8Array, race: number, len: number): Snapshot | null {
  if (b.length < 11 || b[0] !== PKT.snapshot || b[1] !== (race & 255)) return null
  const [nb, nf, ns, nh, nn] = [b[6], b[7], b[8], b[9], b[10]]
  if (b.length !== 11 + bits(nb) + bits(nf) + ns * SLOT + nh * SHOT + nn * NEWS) return null
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), t = d.getUint32(2) - 60_000
  let o = 11
  const list = (n: number) => {
    const out = Array.from({ length: n }, (_, i) => !!(b[o + (i >> 3)] & (1 << (i & 7))))
    o += bits(n)
    return out
  }
  const boxes = list(nb), flowers = list(nf)
  const slots = Array.from({ length: ns }, () => {
    const q = o + KART_BYTES, k = getKart(d, o, len)
    o += SLOT
    return { ...k, item: b[q] - 1, uses: b[q + 1] & 7, ride: !!(b[q + 1] & 8), rolling: !!(b[q + 1] & 16), hostDriven: !!(b[q + 1] & 32), flowers: b[q + 2], foam: b[q + 3] / 10, star: b[q + 4] / 10, guard: !!(b[q + 1] & 64), guessed: !!(b[q + 1] & 128), tapped: b[q + 5] }
  })
  const shots = Array.from({ length: nh }, () => {
    const h = { id: b[o], type: b[o + 1], x: d.getInt16(o + 2) / 100, y: d.getInt16(o + 4) / 100, z: d.getInt16(o + 6) / 100, yaw: (d.getInt8(o + 8) / 127) * Math.PI }
    o += SHOT
    return h
  })
  const news = Array.from({ length: nn }, () => {
    const what = b[o + 6], item = ITEMS[what]?.id as ItemId
    const e = { id: d.getUint16(o), t0: t - b[o + 2] * 10, t: KINDS[b[o + 3]], r: d.getInt8(o + 4), by: d.getInt8(o + 5), item, kind: what === COW ? 'cow' : item }
    o += NEWS
    return e as News
  }).filter((e) => e.t && ('kind' in e ? e.kind : true))
  return { t, boxes, flowers, slots, shots, news }
}

/** `strain`: 0 … 2, how much slower than usual the line is; the host then sends less. */
export function encodePing(type: 3 | 4, id: number, t: number, strain = 0): Uint8Array {
  const b = new Uint8Array(11), d = new DataView(b.buffer)
  b[0] = type
  b[1] = id & 255
  d.setFloat64(2, t)
  b[10] = strain
  return b
}
export function decodePing(b: Uint8Array): { type: 3 | 4; id: number; t: number; strain: number } | null {
  if (b.length !== 11 || (b[0] !== PKT.ping && b[0] !== PKT.pong)) return null
  return { type: b[0], id: b[1], t: new DataView(b.buffer, b.byteOffset, b.byteLength).getFloat64(2), strain: Math.min(2, b[10]) }
}
