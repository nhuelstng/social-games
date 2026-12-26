// Binary packets for the fast lane. A snapshot is everything there is to see,
// so any single one is enough to join, come back, or make up for lost ones.
import { GOODS, type Drunk, type DrunkMood, type Load, noLoad, noOrder, type Spit, type Table, type TablePhase, type Waiter, type World } from './types'

const PKT = { step: 11, world: 12 } as const
const TABLE: TablePhase[] = ['free', 'look', 'order', 'eat']
const SPITS: Spit['phase'][] = ['cold', 'roast', 'done', 'burnt']
const MOODS: DrunkMood[] = ['sway', 'sing', 'flee', 'rowdy', 'held']
const PARTS = [...GOODS, 'empty', 'keg'] as const

const clampI = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x) || 0))
class Out {
  private b = new Uint8Array(2048)
  private d = new DataView(this.b.buffer)
  private o = 0
  u8 = (x: number) => void this.d.setUint8(this.o++, clampI(x, 0, 255))
  i8 = (x: number) => void this.d.setInt8(this.o++, clampI(x, -127, 127))
  u16 = (x: number) => (this.d.setUint16(this.o, clampI(x, 0, 65535)), void (this.o += 2))
  u32 = (x: number) => (this.d.setUint32(this.o, clampI(x, 0, 0xffffffff)), void (this.o += 4))
  unit = (x: number) => this.u8(x * 255)
  cm = (x: number) => this.u16(x * 100)
  angle = (x: number) => this.i8((Math.atan2(Math.sin(x), Math.cos(x)) / Math.PI) * 127)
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
  cm = () => this.u16() / 100
  angle = () => (this.i8() / 127) * Math.PI
  list = <T>(f: () => T): T[] => Array.from({ length: this.u8() }, f)
  end = () => this.o === this.d.byteLength
}

/** One device's waiter, twenty times a second. */
export interface StepNet {
  run: number
  slot: number
  epoch: number
  t: number
  x: number
  y: number
  vx: number
  vy: number
  dir: number
  act: boolean
  presses: number
  whistles: number
}
export function encodeStep(s: StepNet): Uint8Array {
  const o = new Out()
  o.u8(PKT.step), o.u8(s.run & 255), o.u8(s.slot), o.u8(s.epoch), o.u32(s.t)
  o.cm(s.x), o.cm(s.y), o.i8(s.vx * 12), o.i8(s.vy * 12), o.angle(s.dir), o.u8(+s.act), o.u8(s.presses & 255), o.u8(s.whistles & 255)
  return o.done()
}
/** null for anything that isn't a well-formed packet of this shift. */
export function decodeStep(b: Uint8Array, run: number): StepNet | null {
  if (b.length !== 18 || b[0] !== PKT.step || b[1] !== (run & 255)) return null
  const i = new In(b)
  i.u8()
  return { run: i.u8(), slot: i.u8(), epoch: i.u8(), t: i.u32(), x: i.cm(), y: i.cm(), vx: i.i8() / 12, vy: i.i8() / 12, dir: i.angle(), act: i.u8() > 0, presses: i.u8(), whistles: i.u8() }
}

const putLoad = (o: Out, l: Load) => PARTS.forEach((k) => o.u8(l[k]))
const getLoad = (i: In): Load => {
  const l = noLoad()
  for (const k of PARTS) l[k] = i.u8()
  return l
}

export function encodeWorld(run: number, w: World): Uint8Array {
  const o = new Out()
  o.u8(PKT.world), o.u8(run & 255), o.u32(w.t), o.u32(w.sales), o.u16(w.tips), o.u8(w.streak), o.u8(w.clean), o.u8(w.dirty), o.u8(w.prosit * 20)
  o.list(w.waiters, (p) => {
    o.u8(p.slot), o.cm(p.x), o.cm(p.y), o.angle(p.dir), o.u8(p.v * 20), putLoad(o, p.load), o.u8(p.drag)
    o.u8(p.knock), o.i8(p.kx * 12), o.i8(p.ky * 12), o.u8(p.epoch), o.u8(p.ack), o.unit(p.prog), o.u8(+p.stunned), o.u8(p.breath * 20)
  })
  o.list(w.drunks, (d) => (o.u8(d.id), o.cm(d.x), o.cm(d.y), o.angle(d.dir), o.u8(MOODS.indexOf(d.mood)), o.u8(d.kind)))
  o.list(w.tables, (t) => {
    o.u8(TABLE.indexOf(t.phase)), o.u8(t.size), GOODS.forEach((g) => o.u8(t.want[g]))
    o.unit(t.patience), o.u8(t.empty), o.u8(t.tip), o.u8(t.kind)
  })
  o.list(w.taps, (t) => (o.u8(t.level), o.u8(+t.fresh)))
  o.list(w.spits, (s) => (o.u8(SPITS.indexOf(s.phase)), o.unit(s.at), o.u8(s.n)))
  o.list(w.counters, (c) => putLoad(o, c))
  o.list(w.puddles, (p) => (o.u8(p.id), o.cm(p.x), o.cm(p.y), o.unit(p.wet)))
  return o.done()
}
export function decodeWorld(b: Uint8Array, run: number): World | null {
  if (b.length < 20 || b[0] !== PKT.world || b[1] !== (run & 255)) return null
  const i = new In(b)
  try {
    i.u8(), i.u8()
    const w: World = {
      t: i.u32(), sales: i.u32(), tips: i.u16(), streak: i.u8(), clean: i.u8(), dirty: i.u8(), prosit: i.u8() / 20,
      waiters: i.list<Waiter>(() => ({
        slot: i.u8(), x: i.cm(), y: i.cm(), dir: i.angle(), v: i.u8() / 20, load: getLoad(i), drag: i.u8(),
        knock: i.u8(), kx: i.i8() / 12, ky: i.i8() / 12, epoch: i.u8(), ack: i.u8(), prog: i.unit(), stunned: i.u8() > 0, breath: i.u8() / 20,
      })),
      drunks: i.list<Drunk>(() => ({ id: i.u8(), x: i.cm(), y: i.cm(), dir: i.angle(), mood: MOODS[i.u8()] ?? 'sway', kind: i.u8() })),
      tables: i.list<Table>(() => {
        const phase = TABLE[i.u8()] ?? 'free', size = i.u8(), want = noOrder()
        for (const g of GOODS) want[g] = i.u8()
        return { phase, size, want, patience: i.unit(), empty: i.u8(), tip: i.u8(), kind: i.u8() }
      }),
      taps: i.list(() => ({ level: i.u8(), fresh: i.u8() > 0 })),
      spits: i.list<Spit>(() => ({ phase: SPITS[i.u8()] ?? 'cold', at: i.unit(), n: i.u8() })),
      counters: i.list(() => getLoad(i)),
      puddles: i.list(() => ({ id: i.u8(), x: i.cm(), y: i.cm(), wet: i.unit() })),
    }
    return i.end() ? w : null
  } catch {
    return null // cut off somewhere
  }
}
