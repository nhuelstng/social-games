// Kitchen noises, made in code. All short: a bell, plates, a sizzle, an oom-pah.
// On by default, because the phones are half of the fun; the switch is remembered
// on this device.
const KEY = 'sg:kc:mute'

let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  /* no storage: sound on */
}
const listeners = new Set<() => void>()
export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(KEY, m ? '1' : '0')
  } catch {
    /* just for this visit then */
  }
  listeners.forEach((f) => f())
}
export const onMuted = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}

let ctx: AudioContext | null = null
let out: GainNode
let noise: AudioBuffer

/** Browsers only let sound begin with a touch, so this hangs on every one of them until it works. */
export function wake() {
  if (muted) return
  if (!ctx) {
    if (!('AudioContext' in window)) return
    ctx = new AudioContext()
    out = ctx.createGain()
    out.gain.value = 0.32
    const squash = ctx.createDynamicsCompressor()
    out.connect(squash).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}

function env(at: number, peak: number, len: number, attack = 0.004) {
  const g = ctx!.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  g.connect(out)
  return g
}
function tone(f: number, after: number, len: number, peak = 0.5, type: OscillatorType = 'sine', to = f) {
  const at = ctx!.currentTime + after
  const o = ctx!.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f, at)
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + len)
  o.connect(env(at, peak, len))
  o.start(at)
  o.stop(at + len + 0.02)
}
function hiss(f: number, after: number, len: number, peak = 0.4, q = 1, type: BiquadFilterType = 'bandpass', attack = 0.004) {
  const at = ctx!.currentTime + after
  const s = ctx!.createBufferSource()
  s.buffer = noise
  s.loop = true
  const b = ctx!.createBiquadFilter()
  b.type = type
  b.frequency.value = f
  b.Q.value = q
  s.connect(b).connect(env(at, peak, len, attack))
  s.start(at, Math.random() * 0.8)
  s.stop(at + len + 0.02)
}
const bell = (f: number, after: number, peak = 0.4) => [1, 2.76, 5.4].forEach((m, i) => tone(f * m, after, 0.7 / (i + 1), peak / (i * 2 + 1)))
const brass = (f: number, after: number, len: number, peak = 0.35) => {
  tone(f, after, len, peak, 'sawtooth')
  tone(f * 1.006, after, len, peak * 0.6, 'square')
}

const SOUNDS = {
  /** Any control moved. */
  click: () => (hiss(2600, 0, 0.03, 0.25, 2), tone(190, 0, 0.05, 0.25, 'triangle')),
  /** My slip is done. */
  done: () => (bell(1318, 0), bell(1760, 0.09)),
  /** I did it for somebody. */
  hand: () => bell(1568, 0, 0.3),
  /** Nobody asked for that. */
  oops: () => (tone(160, 0, 0.16, 0.5, 'square', 90), hiss(500, 0, 0.09, 0.3)),
  /** My slip ran out: plates. */
  late: () => {
    for (let i = 0; i < 7; i++) {
      const f = 1500 + Math.random() * 3200
      tone(f, i * 0.045 + Math.random() * 0.03, 0.12, 0.16, 'triangle')
      hiss(f, i * 0.05, 0.07, 0.3, 3)
    }
  },
  tick: () => tone(660, 0, 0.12, 0.45, 'triangle'),
  go: () => (bell(880, 0, 0.5), hiss(3800, 0.05, 0.6, 0.18, 0.7)),
  event: () => [0, 0.14, 0.28].forEach((t) => (bell(1046, t, 0.35), hiss(5000, t, 0.05, 0.2))),
  /** Oom-pah, oom-pah. */
  band: () => [0, 0.5, 1, 1.5].forEach((t, i) => (brass(i % 2 ? 87 : 116, t, 0.2), brass(233, t + 0.25, 0.1, 0.2), brass(293, t + 0.25, 0.1, 0.2))),
  sizzle: () => hiss(4200, 0, 1.1, 0.25, 0.6, 'highpass', 0.15),
  clink: () => (bell(2093, 0, 0.35), bell(2349, 0.03, 0.3), bell(2637, 0.07, 0.25)),
  /** Shift done: a little yodel. */
  won: () => [[392, 0], [523, 0.13], [659, 0.26], [1046, 0.39], [784, 0.56], [1046, 0.7]].forEach(([f, t]) => tone(f, t, 0.24, 0.4, 'triangle')),
  /** The Maß is empty. */
  lost: () => [[233, 0, 0.3], [220, 0.32, 0.3], [208, 0.64, 0.3], [196, 0.96, 1]].forEach(([f, t, len]) => brass(f, t, len, 0.28)),
}
export type SoundName = keyof typeof SOUNDS

export function play(name: SoundName) {
  if (muted || !ctx || ctx.state !== 'running') return
  SOUNDS[name]()
}

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* some browsers forbid it before the first tap */
  }
}
