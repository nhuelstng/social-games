// Binary packets for the fast lane. A snapshot is everything one person may know,
// so any single one is enough to join, come back, or make up for lost ones.
import { DEEDS, NEWS, ROLES, type World } from './types'

const PKT = { step: 31, world: 32 } as const
const clampI = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x) || 0))
class Out {
  private b = new Uint8Array(2048)
  private d = new DataView(this.b.buffer)
  private o = 0
  u8 = (x: number) => void this.d.setUint8(this.o++, clampI(x, 0, 255))
  i8 = (x: number) => void this.d.setInt8(this.o++, clampI(x, -127, 127))
  u16 = (x: number) => (this.d.setUint16(this.o, clampI(x, 0, 65535)), void (this.o += 2))
  u32 = (x: number) => (this.d.setUint32(this.o, clampI(x, 0, 0xffffffff)), void (this.o += 4))
  cm = (x: number) => this.u16(x * 100)
  turn = (x: number) => this.i8((Math.atan2(Math.sin(x), Math.cos(x)) / Math.PI) * 127)
  list = <T>(xs: readonly T[], f: (x: T) => void) => (this.u8(xs.length), xs.forEach(f))
  done = () => this.b.slice(0, this.o)
}
class In {
  private d: DataView
  private o = 0
  constructor(b: Uint8Array) {
    this.d = new DataView(b.buffer, b.byteOffset, b.byteLength)
  }
  u8 = () => this.d.getUint8(this.o++)
  i8 = () => this.d.getInt8(this.o++)
  u16 = () => this.d.getUint16((this.o += 2) - 2)
  u32 = () => this.d.getUint32((this.o += 4) - 4)
  cm = () => this.u16() / 100
  turn = () => (this.i8() / 127) * Math.PI
  list = <T>(f: () => T): T[] => Array.from({ length: this.u8() }, f)
  end = () => this.o === this.d.byteLength
}

/** What one device reports about its person, twenty times a second. Goes to the host only. */
export interface StepNet {
  run: number
  slot: number
  epoch: number
  t: number
  x: number
  y: number
  dir: number
  v: number
  use: boolean
  balls: number
}
export function encodeStep(s: StepNet): Uint8Array {
  const o = new Out()
  o.u8(PKT.step), o.u8(s.run & 255), o.u8(s.slot), o.u8(s.epoch), o.u32(s.t), o.cm(s.x), o.cm(s.y), o.turn(s.dir), o.u8(s.v * 40), o.u8(+s.use), o.u8(s.balls & 255)
  return o.done()
}
/** null for anything that isn't a well-formed packet of this night. */
export function decodeStep(b: Uint8Array, run: number): StepNet | null {
  if (b.length !== 16 || b[0] !== PKT.step || b[1] !== (run & 255)) return null
  const i = new In(b)
  i.u8()
  return { run: i.u8(), slot: i.u8(), epoch: i.u8(), t: i.u32(), x: i.cm(), y: i.cm(), dir: i.turn(), v: i.u8() / 40, use: i.u8() > 0, balls: i.u8() }
}

export function encodeWorld(run: number, w: World): Uint8Array {
  const o = new Out(), m = w.me
  o.u8(PKT.world), o.u8(run & 255), o.u32(w.t), o.u32(w.dawn), o.u8(w.over), o.u8(w.fires)
  o.u8(m.slot), o.u8(ROLES.indexOf(m.role)), o.cm(m.x), o.cm(m.y), o.turn(m.dir), o.u8(+m.alive), o.u8(m.warm), o.u8(m.cool * 20), o.u8(m.hex * 10), o.u8(DEEDS.indexOf(m.deed)), o.u8(m.prog * 255), o.u8(m.epoch), o.u8(m.ack)
  o.list(w.pack, o.u8)
  o.list(w.people, (p) => (o.u8(p.slot), o.cm(p.x), o.cm(p.y), o.turn(p.dir), o.u8(p.v * 40), o.u8(DEEDS.indexOf(p.deed))))
  o.list(w.dolls, (d) => (o.cm(d.x), o.cm(d.y), o.i8(d.slot)))
  o.list(w.found, (f) => (o.u8(f.slot), o.u8(ROLES.indexOf(f.role))))
  o.list(w.tracks, (q) => (o.cm(q.x), o.cm(q.y), o.turn(q.dir), o.u8(q.age * 127 + (q.hot ? 128 : 0))))
  o.list(w.balls, (b) => (o.u8(b.id), o.cm(b.x), o.cm(b.y), o.turn(b.dir)))
  o.list(w.news, (n) => (o.u16(n.id), o.u8(NEWS.indexOf(n.kind)), o.cm(n.x), o.cm(n.y), o.i8(n.by), o.i8(n.to)))
  return o.done()
}
export function decodeWorld(b: Uint8Array, run: number): World | null {
  if (b.length < 30 || b[0] !== PKT.world || b[1] !== (run & 255)) return null
  const i = new In(b)
  try {
    i.u8(), i.u8()
    const w: World = {
      t: i.u32(), dawn: i.u32(), over: i.u8() as World['over'], fires: i.u8(),
      me: { slot: i.u8(), role: ROLES[i.u8()] ?? 'folk', x: i.cm(), y: i.cm(), dir: i.turn(), alive: i.u8() > 0, warm: i.u8(), cool: i.u8() / 20, hex: i.u8() / 10, deed: DEEDS[i.u8()] ?? 'none', prog: i.u8() / 255, epoch: i.u8(), ack: i.u8() },
      pack: i.list(i.u8),
      people: i.list(() => ({ slot: i.u8(), x: i.cm(), y: i.cm(), dir: i.turn(), v: i.u8() / 40, deed: DEEDS[i.u8()] ?? 'none' })),
      dolls: i.list(() => ({ x: i.cm(), y: i.cm(), slot: i.i8() })),
      found: i.list(() => ({ slot: i.u8(), role: ROLES[i.u8()] ?? 'folk' })),
      tracks: i.list(() => {
        const x = i.cm(), y = i.cm(), dir = i.turn(), a = i.u8()
        return { x, y, dir, age: (a & 127) / 127, hot: a > 127 }
      }),
      balls: i.list(() => ({ id: i.u8(), x: i.cm(), y: i.cm(), dir: i.turn() })),
      news: i.list(() => ({ id: i.u16(), kind: NEWS[i.u8()] ?? 'throw', x: i.cm(), y: i.cm(), by: i.i8(), to: i.i8() })),
    }
    return i.end() ? w : null
  } catch {
    return null // cut off somewhere
  }
}
