// The band: tuba, accordion with a second voice below the tune, a little drum, and the
// sound of slaps. All made in code. The wall clock leads; every bar is placed on the
// audio clock just before it is due, earlier by what the speaker takes, so that several
// phones in one room play together.
import { type Bar, CLAP, type Sheet } from '../../game/plattln/songs'

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(`sg:pl:${k}`)
    } catch {
      return null
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(`sg:pl:${k}`, v)
    } catch {
      /* just for this visit */
    }
  },
}

/** What this device plays: everything, only the slaps (another phone has the band), or nothing. */
export type Sound = 'all' | 'slaps' | 'off'
export const SOUNDS: readonly (readonly [Sound, string])[] = [['all', 'Band and slaps'], ['slaps', 'Only my slaps'], ['off', 'Nothing']]
let sound = (SOUNDS.find(([s]) => s === store.get('sound'))?.[0] ?? 'all') as Sound
export const getSound = () => sound
export function setSound(s: Sound) {
  sound = s
  store.set('sound', s)
  if (bus && ctx) bus.gain.setTargetAtTime(s === 'all' ? 0.5 : 0, ctx.currentTime, 0.05)
}

/** How late this device is, in ms, learnt from how its owner slaps. */
let delay = Math.max(-150, Math.min(300, Number(store.get('delay')) || 0))
export const getDelay = () => delay
export function setDelay(ms: number) {
  delay = Math.round(Math.max(-150, Math.min(300, ms)))
  store.set('delay', String(delay))
}

let ctx: AudioContext | null = null
let bus: GainNode, hands: GainNode, noise: AudioBuffer
/** Browsers only let sound begin with a touch, so this hangs on every one until it works. */
export function wake() {
  if (!ctx) {
    if (!('AudioContext' in window)) return
    ctx = new AudioContext({ latencyHint: 'interactive' })
    const squash = ctx.createDynamicsCompressor()
    squash.connect(ctx.destination)
    bus = ctx.createGain()
    bus.gain.value = sound === 'all' ? 0.5 : 0
    bus.connect(squash)
    hands = ctx.createGain()
    hands.gain.value = 0.9
    hands.connect(squash)
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}
export const awake = () => ctx?.state === 'running'

function env(at: number, peak: number, len: number, attack: number, to: AudioNode) {
  const g = ctx!.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.setValueAtTime(peak, at + Math.max(attack, len * 0.6))
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  g.connect(to)
  return g
}
function tone(f: number, at: number, len: number, peak: number, type: OscillatorType, to: AudioNode, end = f, attack = 0.012) {
  const o = ctx!.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f, at)
  if (end !== f) o.frequency.exponentialRampToValueAtTime(end, at + len)
  o.connect(env(at, peak, len, attack, to))
  o.start(at)
  o.stop(at + len + 0.03)
}
function hiss(f: number, at: number, len: number, peak: number, q: number, to: AudioNode, type: BiquadFilterType = 'bandpass') {
  const s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter()
  s.buffer = noise
  b.type = type
  b.frequency.value = f
  b.Q.value = q
  s.connect(b).connect(env(at, peak, len, 0.002, to))
  s.start(at, Math.random() * 0.2)
  s.stop(at + len + 0.03)
}

/** A slap you hear at once. Skin on leather is dull, a shoe is hard, hands are bright. */
export function slap(lane: number, good = true, loud = 1) {
  if (!ctx || !awake() || sound === 'off') return
  const at = ctx.currentTime
  if (!good) return tone(120, at, 0.07, 0.2 * loud, 'triangle', hands, 80, 0.003)
  if (lane === CLAP) return [0, 0.009].forEach((d) => hiss(1700, at + d, 0.09, 0.9 * loud, 0.9, hands))
  if (lane === 0 || lane === 3) {
    hiss(2600, at, 0.035, 0.6 * loud, 1.4, hands)
    return tone(lane ? 420 : 380, at, 0.06, 0.45 * loud, 'triangle', hands, 200, 0.002)
  }
  hiss(lane === 1 ? 850 : 1000, at, 0.07, 0.95 * loud, 0.8, hands)
  tone(170, at, 0.06, 0.4 * loud, 'sine', hands, 90, 0.002)
}

// ---------- the tune ----------

const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const midi = (n: string) => 12 * (Number(n[1]) + 1) + STEP[n[0]]
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
const CHORD: Record<string, number[]> = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2, 5] }

/** The second voice: the nearest note of the chord that is at least a third lower. */
export function second(m: number, chord: string) {
  for (let x = m - 3; x > m - 12; x--) if (CHORD[chord].includes(x % 12)) return x
  return m - 12
}

function reed(m: number, at: number, len: number, peak: number) {
  const low = ctx!.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 2400
  low.connect(bus)
  tone(hz(m) * 1.004, at, len, peak, 'sawtooth', low)
  tone(hz(m) * 0.996, at, len, peak * 0.8, 'square', low)
}

function playBar(b: Bar, at: number, key: number, rng = Math.random) {
  const e = b.slot / 1000, bass = 36 + CHORD[b.chord][0] + key, fifth = b.chord === 'C' ? bass + 7 : bass - 5
  const thin = b.part === 'show' || b.part === 'watch'
  // Oom …
  tone(hz((b.at % 2 ? fifth : bass) + (bass > 44 ? -12 : 0)), at, e * 1.7, 0.6, 'triangle', bus)
  hiss(130, at, 0.09, 0.8, 0.7, bus, 'lowpass')
  // … pah, pah.
  for (let i = 2; i < b.slots; i += 2) {
    for (const c of CHORD[b.chord].slice(0, 3)) reed(60 + ((c + key + 12) % 12), at + i * e, e * 0.75, thin ? 0.05 : 0.065)
    hiss(5200, at + i * e, 0.035, 0.16, 0.8, bus, 'highpass')
  }
  if (b.part === 'end') {
    // "Juchhu!"
    tone(hz(67 + key), at, 0.22, 0.4, 'sine', bus, hz(79 + key))
    tone(hz(84 + key), at + 0.24, 0.7, 0.45, 'sine', bus, hz(76 + key))
  }
  b.notes.forEach((n, i) => {
    if (n === '-' || n === '.') return
    let len = 1
    while (b.notes[i + len] === '-') len++
    const m = midi(n), t = at + i * e + (rng() - 0.5) * 0.006
    reed(m + key, t, len * e * 0.92, 0.17)
    reed(second(m, b.chord) + key, t, len * e * 0.92, 0.09)
  })
}

/** Plays a song from wherever it is now. `ms()` is the time in the song. Returns a way to stop. */
export function perform(sheet: Sheet, ms: () => number): () => void {
  let next = 0, gone = 0, base: number | null = null
  const step = () => {
    if (!ctx || !awake()) {
      base = null
      return
    }
    // Both clocks run at nearly the same speed; follow slowly, jump only after a real break.
    const seen = ctx.currentTime * 1000 - ms()
    if (base === null || Math.abs(seen - base) > 70) {
      base = seen
      next = Math.max(gone, sheet.bars.findIndex((b) => b.t >= ms() + 40))
      if (next < 0) next = sheet.bars.length
    } else base += (seen - base) * 0.1
    const lag = (ctx.outputLatency || ctx.baseLatency || 0) * 1000
    while (next < sheet.bars.length && sheet.bars[next].t < ms() + 1300) {
      const b = sheet.bars[next++]
      gone = next
      if (sound === 'all') playBar(b, Math.max(ctx.currentTime, (b.t + base - lag) / 1000), sheet.song.key > 6 ? sheet.song.key - 12 : sheet.song.key)
    }
  }
  step()
  const t = setInterval(step, 100)
  return () => {
    clearInterval(t)
    if (!ctx) return
    // What is already on its way fades out with its bus.
    const was = bus, now = ctx.currentTime
    was.gain.cancelScheduledValues(now)
    was.gain.setTargetAtTime(0, now, 0.08)
    setTimeout(() => was.disconnect(), 1800)
    const fresh = ctx.createGain()
    fresh.gain.value = sound === 'all' ? 0.5 : 0
    fresh.connect(hands.context.destination)
    bus = fresh
  }
}
