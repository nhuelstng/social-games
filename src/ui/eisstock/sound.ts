// Ice, wood and breath, made in code. The slide is one long noise that follows the speed;
// the rest is short. On by default (this game is half sound), with a switch per device.
const KEY = 'sg:es:mute'
let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  /* no storage: sound on */
}
let ctx: AudioContext | null = null
let out: GainNode
let noise: AudioBuffer
let hum: { hiss: GainNode; band: BiquadFilterNode; low: GainNode } | null = null

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(KEY, m ? '1' : '0')
  } catch {
    /* just for this visit then */
  }
  if (ctx) out.gain.value = m ? 0 : 0.42
  if (!m) wake()
}

/** Browsers only let sound begin with a touch. */
export function wake() {
  if (muted) return
  if (!ctx) {
    if (!('AudioContext' in window)) return
    ctx = new AudioContext()
    out = ctx.createGain()
    out.gain.value = 0.42
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), hiss = ctx.createGain(), deep = ctx.createBiquadFilter(), low = ctx.createGain()
    src.buffer = noise
    src.loop = true
    band.type = 'bandpass'
    band.Q.value = 0.9
    deep.type = 'lowpass'
    deep.frequency.value = 130
    hiss.gain.value = low.gain.value = 0
    src.connect(band).connect(hiss).connect(out)
    src.connect(deep).connect(low).connect(out)
    src.start()
    hum = { hiss, band, low }
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}
export function hush() {
  slideAt(0)
}
/** The sound of something sliding at `v` m/s; 0 stops it. */
export function slideAt(v: number, rough = 1) {
  if (!ctx || !hum) return
  const t = ctx.currentTime, f = Math.min(1, v / 9)
  hum.hiss.gain.setTargetAtTime(f * 0.2 * rough, t, 0.05)
  hum.band.frequency.setTargetAtTime(500 + f * 1900, t, 0.06)
  hum.low.gain.setTargetAtTime(f * 0.9, t, 0.06)
}

function shape(at: number, peak: number, len: number, attack = 0.003) {
  const g = ctx!.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  g.connect(out)
  return g
}
function tone(f: number, after: number, len: number, peak: number, type: OscillatorType = 'sine', to = f) {
  const at = ctx!.currentTime + after, o = ctx!.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f, at)
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + len)
  o.connect(shape(at, peak, len))
  o.start(at)
  o.stop(at + len + 0.02)
}
function puff(f: number, after: number, len: number, peak: number, q = 1, attack = 0.003, type: BiquadFilterType = 'bandpass') {
  const at = ctx!.currentTime + after, s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter()
  s.buffer = noise
  s.loop = true
  b.type = type
  b.frequency.value = f
  b.Q.value = q
  s.connect(b).connect(shape(at, peak, len, attack))
  s.start(at, Math.random())
  s.stop(at + len + 0.02)
}
/** People saying "ooh": a few voices through a mouth. */
function crowd(from: number, to: number, len: number, peak: number) {
  for (let i = 0; i < 5; i++) {
    const f = [98, 131, 165, 196, 247][i] * (0.97 + Math.random() * 0.06), at = ctx!.currentTime + Math.random() * 0.09
    const o = ctx!.createOscillator(), m = ctx!.createBiquadFilter()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * from, at)
    o.frequency.linearRampToValueAtTime(f * to, at + len)
    m.type = 'bandpass'
    m.frequency.value = 620
    m.Q.value = 3
    o.connect(m).connect(shape(at, peak, len, 0.12))
    o.start(at)
    o.stop(at + len + 0.05)
  }
}
const loud = (v: number) => Math.min(1, 0.15 + v / 6)
const SOUNDS = {
  /** Wood on wood, under the open sky. */
  knock: (v: number) => {
    const g = loud(v)
    puff(1900, 0, 0.03, g * 0.9, 1.2)
    tone(410, 0, 0.16, g * 0.8, 'triangle', 330)
    tone(655, 0, 0.09, g * 0.45, 'triangle', 560)
    tone(170, 0, 0.2, g * 0.6, 'sine', 120)
    puff(1500, 0.19, 0.05, g * 0.1, 1.5)
  },
  daube: (v: number) => (tone(980, 0, 0.08, loud(v) * 0.6, 'triangle', 760), puff(3000, 0, 0.02, loud(v) * 0.6)),
  wall: (v: number) => (tone(120, 0, 0.25, loud(v) * 0.9, 'triangle', 80), puff(420, 0, 0.14, loud(v) * 0.9, 0.8)),
  snow: () => puff(900, 0, 0.5, 0.5, 0.5, 0.03, 'lowpass'),
  quack: () => [0, 0.17, 0.31].forEach((t) => (tone(430, t, 0.12, 0.3, 'sawtooth', 270), tone(860, t, 0.1, 0.12, 'square', 560))),
  wings: () => [0, 0.09, 0.18, 0.27, 0.36, 0.45].forEach((t) => puff(700, t, 0.07, 0.35, 0.7)),
  go: () => puff(500, 0, 0.22, 0.5, 0.6, 0.05),
  sweep: () => [0, 0.16, 0.32, 0.48].forEach((t, i) => puff(i % 2 ? 3400 : 2700, t, 0.13, 0.3, 0.8, 0.04)),
  turn: () => (tone(784, 0, 0.25, 0.3, 'triangle'), tone(1047, 0.13, 0.4, 0.3, 'triangle')),
  tick: () => tone(1250, 0, 0.05, 0.25, 'triangle'),
  ooh: () => crowd(1, 0.82, 0.8, 0.35),
  yay: () => (crowd(1, 1.35, 0.7, 0.5), [0.1, 0.2, 0.28, 0.4, 0.47, 0.6].forEach((t) => puff(1500 + Math.random() * 900, t, 0.04, 0.3, 1))),
  shout: (k: number) => crowd([1.2, 1, 1.4, 0.9][k] ?? 1, [1.5, 1.4, 0.8, 1.3][k] ?? 1, 0.32, 0.4),
  /** The church tower has something to say at the end. */
  end: () => [[523, 0], [659, 0.16], [784, 0.32], [1047, 0.5], [784, 0.7], [1047, 0.86]].forEach(([f, t]) => (tone(f, t, 0.5, 0.35, 'triangle'), tone(f * 2.01, t, 0.3, 0.1))),
}
export type SoundName = keyof typeof SOUNDS
export function play(name: SoundName, v = 1) {
  if (muted || !ctx || ctx.state !== 'running') return
  SOUNDS[name](v)
}
export function buzz(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* some browsers forbid it */
  }
}
