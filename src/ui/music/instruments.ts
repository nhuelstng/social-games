// The instruments. All made in code: a wave with the right overtones, how it begins and
// ends, and one filter per player. A note is one oscillator (two for the accordion), so
// the whole band stays below what a phone notices.
import type { Inst } from '../../game/plattln/songs'
import type { Drum, Hit } from './arrange'
import { hz } from './theory'

interface Voice {
  /** Strength of the overtones, from the fundamental up. */
  wave: number[]
  /** A second reed, this many cents off. */
  twin?: number
  attack: number
  /** Dies away by itself after this many seconds. Without it a note lasts as long as it is held. */
  ring?: number
  /** Trembling, in cents, once a note has settled. */
  vibrato?: number
  /** Starts this many cents too low. */
  scoop?: number
  /** Low-pass in Hz. */
  low: number
  /** What the throat or the box adds: frequency, sharpness, dB. */
  body?: [number, number, number][]
  /** Lowest and highest note a tune may ask for. */
  range: [number, number]
  gain: number
  pan: number
  /** How much of it goes into the room. */
  room: number
}

// `gain` is measured, not guessed: a scale on each of them comes out equally loud.
const VOICES: Record<Inst, Voice> = {
  accordion: { wave: [1, 0.7, 0.55, 0.4, 0.28, 0.22, 0.14, 0.1, 0.07, 0.05], twin: 13, attack: 0.02, low: 3200, range: [53, 92], gain: 0.22, pan: -0.15, room: 0.12 },
  clarinet: { wave: [1, 0.06, 0.6, 0.06, 0.36, 0.06, 0.16, 0.05, 0.08], attack: 0.022, vibrato: 5, low: 3400, range: [50, 91], gain: 0.27, pan: 0.2, room: 0.2 },
  trumpet: { wave: [0.6, 0.85, 1, 0.8, 0.6, 0.42, 0.3, 0.2, 0.13, 0.08], attack: 0.018, vibrato: 7, scoop: 35, low: 4200, body: [[1300, 1, 4]], range: [54, 84], gain: 0.24, pan: 0.1, room: 0.2 },
  flugel: { wave: [1, 0.75, 0.45, 0.22, 0.1, 0.05], attack: 0.035, vibrato: 9, scoop: 30, low: 1900, range: [52, 82], gain: 0.31, pan: -0.2, room: 0.26 },
  horns: { wave: [1, 0.8, 0.6, 0.35, 0.2, 0.1], attack: 0.016, low: 1700, range: [43, 76], gain: 0.16, pan: 0.25, room: 0.15 },
  // Phones play nothing below 200 Hz: there the overtones have to tell what the tuba plays.
  tuba: { wave: [1, 0.8, 0.62, 0.42, 0.26, 0.15, 0.08], attack: 0.022, scoop: 50, low: 1100, range: [34, 67], gain: 0.5, pan: 0, room: 0.08 },
  voice: { wave: [1, 0.72, 0.5, 0.42, 0.34, 0.26, 0.2, 0.15, 0.1, 0.07], attack: 0.03, vibrato: 22, scoop: 90, low: 3600, body: [[560, 2.2, 9], [1050, 3, 6], [2700, 3, 7]], range: [57, 84], gain: 0.17, pan: 0, room: 0.4 },
  zither: { wave: [1, 0.65, 0.5, 0.36, 0.25, 0.2, 0.14, 0.1, 0.07], attack: 0.003, ring: 1.3, low: 4200, body: [[2100, 1.2, 4]], range: [48, 88], gain: 0.4, pan: 0.25, room: 0.25 },
  hackbrett: { wave: [1, 0.35, 0.6, 0.2, 0.3, 0.1, 0.16, 0.05, 0.08], twin: 7, attack: 0.002, ring: 0.6, low: 5200, body: [[1500, 1.5, 4]], range: [52, 92], gain: 0.25, pan: -0.25, room: 0.28 },
  guitar: { wave: [1, 0.6, 0.35, 0.2, 0.12, 0.07], attack: 0.004, ring: 0.9, low: 2300, range: [40, 79], gain: 0.3, pan: -0.2, room: 0.15 },
  pizz: { wave: [1, 0.7, 0.4, 0.22, 0.1], attack: 0.006, ring: 0.5, low: 1000, range: [36, 79], gain: 0.8, pan: 0, room: 0.2 },
  spiel: { wave: [1, 0, 0, 0.3, 0, 0, 0, 0, 0, 0.08], attack: 0.002, ring: 1.4, low: 6000, range: [60, 96], gain: 0.38, pan: 0.3, room: 0.4 },
}

/** Could this one play that note in a tune? */
export const fits = (i: Inst, m: number) => m >= VOICES[i].range[0] && m <= VOICES[i].range[1]

type Strip = { in: GainNode; wave: PeriodicWave; v: Voice }

/** One band on one audio clock. Everything it plays goes into `out`. */
export class Orchestra {
  private readonly strips = new Map<Inst, Strip>()
  private readonly wobble: OscillatorNode
  private readonly noise: AudioBuffer
  private readonly dry: GainNode
  private readonly room: ConvolverNode | null = null

  /** `room`: a small wooden hall around it. Costs a little, so not beside a race. */
  constructor(readonly ctx: BaseAudioContext, out: AudioNode, room = true) {
    this.dry = ctx.createGain()
    this.dry.connect(out)
    // One vibrato for all.
    this.wobble = ctx.createOscillator()
    this.wobble.frequency.value = 5.4
    this.wobble.start()
    this.noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    if (!room) return
    const len = Math.round(ctx.sampleRate * 0.7), ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch)
      let soft = 0
      for (let i = 0; i < len; i++) {
        soft += (Math.random() * 2 - 1 - soft) * 0.35
        x[i] = soft * (1 - i / len) ** 4
      }
    }
    this.room = ctx.createConvolver()
    this.room.buffer = ir
    this.room.connect(this.dry)
  }

  /** Fades out, with everything that is already on its way, and lets go. */
  stop(seconds = 0.3) {
    const now = this.ctx.currentTime
    this.dry.gain.setTargetAtTime(0, now, seconds / 3)
    this.wobble.stop(now + seconds + 0.1)
    this.wobble.onended = () => this.dry.disconnect()
  }

  private strip(i: Inst): Strip {
    const known = this.strips.get(i)
    if (known) return known
    const { ctx } = this, v = VOICES[i], input = ctx.createGain()
    const real = new Float32Array(v.wave.length + 1), imag = Float32Array.from([0, ...v.wave])
    let last: AudioNode = input
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = v.low
    low.Q.value = 0.5
    last = last.connect(low)
    for (const [f, q, db] of v.body ?? []) {
      const b = ctx.createBiquadFilter()
      b.type = 'peaking'
      b.frequency.value = f
      b.Q.value = q
      b.gain.value = db
      last = last.connect(b)
    }
    if ('createStereoPanner' in ctx) {
      const p = ctx.createStereoPanner()
      p.pan.value = v.pan
      last = last.connect(p)
    }
    last.connect(this.dry)
    if (this.room) {
      const send = ctx.createGain()
      send.gain.value = v.room
      last.connect(send).connect(this.room)
    }
    const made = { in: input, wave: ctx.createPeriodicWave(real, imag), v }
    this.strips.set(i, made)
    return made
  }

  /** Plays one note: `at` on the audio clock, `len` in seconds. */
  play(h: Pick<Hit, 'who' | 'm' | 'v'>, at: number, len: number) {
    if (!(h.who in VOICES)) return this.drum(h.who as Drum, at, h.v)
    const { ctx } = this, s = this.strip(h.who as Inst), { v } = s, peak = h.v * v.gain
    const g = ctx.createGain(), stop = v.ring ? Math.max(0.15, Math.min(v.ring, len + 0.25)) : Math.max(0.07, len * 0.94)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(peak, at + Math.min(v.attack, stop / 3))
    if (v.ring) g.gain.exponentialRampToValueAtTime(peak * 0.004, at + stop)
    else {
      g.gain.linearRampToValueAtTime(peak * 0.78, at + Math.min(0.12, stop * 0.6))
      g.gain.setValueAtTime(peak * 0.78, at + Math.max(stop * 0.62, stop - 0.06))
      g.gain.linearRampToValueAtTime(0, at + stop)
    }
    g.connect(s.in)
    const f = hz(h.m)
    for (const cents of v.twin ? [v.twin / 2, -v.twin / 2] : [0]) {
      const o = ctx.createOscillator()
      o.setPeriodicWave(s.wave)
      o.frequency.value = f
      if (v.scoop) {
        o.detune.setValueAtTime(cents - v.scoop, at)
        o.detune.linearRampToValueAtTime(cents, at + 0.045)
      } else o.detune.value = cents
      if (v.vibrato && stop > 0.4) {
        const depth = ctx.createGain()
        depth.gain.setValueAtTime(0, at)
        depth.gain.setValueAtTime(0, at + 0.18)
        depth.gain.linearRampToValueAtTime(v.vibrato, at + 0.4)
        this.wobble.connect(depth).connect(o.detune)
        o.onended = () => depth.disconnect()
      }
      o.connect(g)
      o.start(at)
      o.stop(at + stop + 0.01)
    }
  }

  private hiss(at: number, len: number, peak: number, type: BiquadFilterType, f: number, q = 0.7) {
    const { ctx } = this, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = this.noise
    b.type = type
    b.frequency.value = f
    b.Q.value = q
    g.gain.setValueAtTime(peak, at)
    g.gain.exponentialRampToValueAtTime(0.0005, at + len)
    s.connect(b).connect(g).connect(this.dry)
    s.start(at, Math.random() * 0.1)
    s.stop(at + len + 0.01)
  }
  private ping(at: number, from: number, to: number, len: number, peak: number, type: OscillatorType = 'sine') {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + len)
    g.gain.setValueAtTime(peak, at)
    g.gain.exponentialRampToValueAtTime(0.0005, at + len)
    o.connect(g).connect(this.dry)
    o.start(at)
    o.stop(at + len + 0.01)
  }
  private drum(d: Drum, at: number, v: number) {
    if (d === 'kick') return this.ping(at, 115, 48, 0.13, 0.34 * v)
    if (d === 'brush') return this.hiss(at, 0.07, 0.09 * v, 'bandpass', 6200)
    if (d === 'hat') return this.hiss(at, 0.035, 0.12 * v, 'highpass', 7000)
    if (d === 'tick') return this.hiss(at, 0.03, 0.07 * v, 'highpass', 8000)
    if (d === 'snare') return this.hiss(at, 0.06, 0.1 * v, 'bandpass', 4800, 0.6)
    if (d === 'crash') return this.hiss(at, 0.45, 0.1 * v, 'highpass', 5500)
    this.ping(at, 830, 826, 0.22, 0.04 * v, 'square')
    this.ping(at, 1231, 1226, 0.14, 0.025 * v, 'square')
  }

  /** The dancers' own instrument. */
  shout(key: number, at: number) {
    // "Juchhu!"
    this.ping(at, hz(67 + key), hz(79 + key), 0.22, 0.2)
    this.play({ who: 'voice', m: 84 + key, v: 1 }, at + 0.22, 0.25)
    this.play({ who: 'voice', m: 76 + key, v: 0.9 }, at + 0.47, 0.6)
  }
}
