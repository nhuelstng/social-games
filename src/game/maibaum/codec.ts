// Binary packets for the fast lane, as in wiesn/codec.ts. A snapshot is
// everything one side may know, so any single one is enough to join, come back,
// or make up for lost ones.
import { DOINGS, type Foe, KNOWS, type Mate, type Noise, NOISES, type Side, type World } from './types'

const PKT = { step: 22, world: 23 } as const

const clampI = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x) || 0))
class Out {
  private b = new Uint8Array(1536)
  private d = new DataView(this.b.buffer)
  private o = 0
  u8 = (x: number) => void this.d.setUint8(this.o++, clampI(x, 0, 255))
  i8 = (x: number) => void this.d.setInt8(this.o++, clampI(x, -127, 127))
  u16 = (x: number) => (this.d.setUint16(this.o, clampI(x, 0, 65535)), void (this.o += 2))
  u32 = (x: number) => (this.d.setUint32(this.o, clampI(x, 0, 0xffffffff)), void (this.o += 4))
  unit = (x: number) => this.u8(x * 255)
  /** Centimetres, down to 20 m left of the map: poles stick out. */
  pos = (x: number) => this.u16((x + 20) * 100)
  /** Fine enough that the end of a long pole doesn't jump. */
  turn = (x: number) => this.u16(((((x / (2 * Math.PI)) % 1) + 1) % 1) * 65535)
  list = <T>(xs: T[], f: (x: T) => void) => (this.u8(xs.length), xs.forEach(f))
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
  unit = () => this.u8() / 255
  pos = () => this.u16() / 100 - 20
  turn = () => {
    const a = (this.u16() / 65535) * 2 * Math.PI
    return a > Math.PI ? a - 2 * Math.PI : a
  }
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
  sx: number
  sy: number
  act: boolean
  presses: number
}
export function encodeStep(s: StepNet): Uint8Array {
  const o = new Out()
  o.u8(PKT.step), o.u8(s.run & 255), o.u8(s.slot), o.u8(s.epoch), o.u32(s.t), o.pos(s.x), o.pos(s.y), o.turn(s.dir), o.u8(s.v * 40)
  o.i8(s.sx * 127), o.i8(s.sy * 127), o.u8(+s.act), o.u8(s.presses & 255)
  return o.done()
}
/** null for anything that isn't a well-formed packet of this night. */
export function decodeStep(b: Uint8Array, run: number): StepNet | null {
  if (b.length !== 19 || b[0] !== PKT.step || b[1] !== (run & 255)) return null
  const i = new In(b)
  i.u8()
  return { run: i.u8(), slot: i.u8(), epoch: i.u8(), t: i.u32(), x: i.pos(), y: i.pos(), dir: i.turn(), v: i.u8() / 40, sx: i.i8() / 127, sy: i.i8() / 127, act: i.u8() > 0, presses: i.u8() }
}

export function encodeWorld(run: number, w: World): Uint8Array {
  const o = new Out(), p = w.pole
  o.u8(PKT.world), o.u8(run & 255), o.u8(w.side), o.u32(w.t), o.u8(w.crates), o.u32(w.stolen), o.u16(w.down)
  o.list(w.mates, (m) => {
    o.u8(m.slot), o.pos(m.x), o.pos(m.y), o.turn(m.dir), o.u8(m.v * 40), o.u8(DOINGS.indexOf(m.doing)), o.i8(m.grip), o.i8(m.sx * 127), o.i8(m.sy * 127)
    o.u8(m.wait * 15), o.unit(m.prog), o.u8(m.cool * 20), o.unit(m.oil), o.u8(m.epoch), o.u8(m.ack)
  })
  o.list(w.foes, (f) => (o.u8(f.slot), o.pos(f.x), o.pos(f.y), o.turn(f.dir), o.u8(f.v * 40), o.u8(DOINGS.indexOf(f.doing)), o.unit(f.oil)))
  o.u8(KNOWS.indexOf(p.know)), o.pos(p.x), o.pos(p.y), o.turn(p.a), o.u8(+p.up), o.u8(p.dressed), o.i8(p.hand), o.unit(p.save), o.u8(+p.tough)
  o.list(w.noises, (n) => (o.u16(n.id), o.u8(NOISES.indexOf(n.kind)), o.pos(n.x), o.pos(n.y), o.u8(+n.mine), o.u8(n.reach * 10), o.i8(n.by)))
  return o.done()
}
export function decodeWorld(b: Uint8Array, run: number): World | null {
  if (b.length < 20 || b[0] !== PKT.world || b[1] !== (run & 255)) return null
  const i = new In(b)
  try {
    i.u8(), i.u8()
    const w: World = {
      side: (i.u8() & 1) as Side, t: i.u32(), crates: i.u8(), stolen: i.u32(), down: i.u16(),
      mates: i.list<Mate>(() => ({
        slot: i.u8(), x: i.pos(), y: i.pos(), dir: i.turn(), v: i.u8() / 40, doing: DOINGS[i.u8()] ?? 'walk', grip: i.i8(), sx: i.i8() / 127, sy: i.i8() / 127,
        wait: i.u8() / 15, prog: i.unit(), cool: i.u8() / 20, oil: i.unit(), epoch: i.u8(), ack: i.u8(),
      })),
      foes: i.list<Foe>(() => ({ slot: i.u8(), x: i.pos(), y: i.pos(), dir: i.turn(), v: i.u8() / 40, doing: DOINGS[i.u8()] ?? 'walk', oil: i.unit() })),
      pole: { know: KNOWS[i.u8()] ?? 'last', x: i.pos(), y: i.pos(), a: i.turn(), up: i.u8() > 0, dressed: i.u8(), hand: i.i8(), save: i.unit(), tough: i.u8() > 0 },
      noises: i.list<Noise>(() => ({ id: i.u16(), kind: NOISES[i.u8()] ?? 'step', x: i.pos(), y: i.pos(), mine: i.u8() > 0, reach: i.u8() / 10, by: i.i8() })),
    }
    return i.end() ? w : null
  } catch {
    return null // cut off somewhere
  }
}
