// The night's noises, made here: nothing to load. Everything that can be heard
// can also be seen (scene.ts draws a ring and a word), so the switch costs nothing.
import { useSyncExternalStore } from 'react'
import type { NoiseKind } from '../../game/maibaum/types'

const KEY = 'sg:mb:muted'
interface Tone {
  at?: number
  vol?: number
  wave?: OscillatorType
  /** Glide to this frequency. */
  to?: number
  attack?: number
  /** Filter: low-pass, or band-pass when `q` is given. */
  cut?: number
  cutTo?: number
  q?: number
}

class NightSound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private hiss!: AudioBuffer
  private pan = 0
  private vol = 1
  muted = false
  private listeners = new Set<() => void>()

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === '1'
    } catch {
      /* private window */
    }
  }
  subscribe = (f: () => void) => (this.listeners.add(f), () => void this.listeners.delete(f))
  /** Browsers only allow sound after a tap. */
  unlock = () => {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      const c = (this.ctx = new AC()), press = c.createDynamicsCompressor()
      this.out = c.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.out.connect(press).connect(c.destination)
      this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const d = this.hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }
  toggle = () => {
    this.muted = !this.muted
    try {
      localStorage.setItem(KEY, this.muted ? '1' : '0')
    } catch {
      /* holds until the page is closed */
    }
    this.unlock()
    if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.03)
    this.listeners.forEach((f) => f())
  }

  private chain(src: AudioScheduledSourceNode, dur: number, o: Tone) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), g = c.createGain(), attack = Math.min(o.attack ?? 0.008, dur / 2)
    let node: AudioNode = src
    if (o.cut) {
      const f = c.createBiquadFilter()
      f.type = o.q ? 'bandpass' : 'lowpass'
      f.frequency.setValueAtTime(o.cut, t)
      if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + dur)
      if (o.q) f.Q.value = o.q
      node = node.connect(f)
    }
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (o.vol ?? 0.4) * this.vol), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    node = node.connect(g)
    if (c.createStereoPanner) {
      const p = c.createStereoPanner()
      p.pan.value = this.pan
      node = node.connect(p)
    }
    node.connect(this.out)
    return t
  }
  private tone(f: number, dur: number, o: Tone = {}) {
    const osc = this.ctx!.createOscillator()
    osc.type = o.wave ?? 'triangle'
    const t = this.chain(osc, dur, o)
    osc.frequency.setValueAtTime(f, t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur * 0.9)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }
  private noise(dur: number, o: Tone = {}) {
    const s = this.ctx!.createBufferSource()
    s.buffer = this.hiss
    s.loop = true
    const t = this.chain(s, dur, o)
    s.start(t, Math.random() * 0.8)
    s.stop(t + dur + 0.02)
  }
  private bark() {
    for (const at of [0, 0.2]) {
      this.tone(420, 0.13, { wave: 'sawtooth', to: 190, at, vol: 0.4, cut: 1600 })
      this.noise(0.08, { at, vol: 0.28, cut: 1400, q: 1 })
    }
  }

  /** `vol` 0 … 1, `pan` -1 (left) … 1. */
  play(kind: NoiseKind | 'crickets' | 'tick' | 'dawn' | 'bell' | 'grab' | 'lost', vol = 1, pan = 0) {
    if (this.ctx?.state !== 'running' || this.muted || vol < 0.02) return
    this.vol = vol
    this.pan = Math.max(-1, Math.min(1, pan))
    const r = Math.random()
    switch (kind) {
      case 'step': // boots on cobbles
        this.noise(0.05, { vol: 0.5, cut: 700 + r * 500, q: 1.4, attack: 0.002 })
        return this.tone(105 + r * 20, 0.06, { to: 60, vol: 0.45, wave: 'sine' })
      case 'creak': // a long fir on six tired shoulders
        for (let i = 0; i < 9; i++) this.noise(0.022, { at: i * (0.028 + r * 0.012), vol: 0.5, cut: 640 + i * 55 + r * 120, q: 14, attack: 0.002 })
        return this.tone(170 + r * 50, 0.32, { wave: 'sawtooth', to: 240 + r * 60, vol: 0.05, cut: 900, q: 9, attack: 0.05 })
      case 'bump':
        this.tone(130, 0.28, { wave: 'sine', to: 48, vol: 0.9 })
        return this.noise(0.12, { vol: 0.6, cut: 900, cutTo: 200, attack: 0.002 })
      case 'drop':
        for (const at of [0, 0.16, 0.25]) {
          this.tone(150 - at * 160, 0.3, { wave: 'sine', to: 44, at, vol: 0.85 - at * 1.6 })
          this.noise(0.1, { at, vol: 0.5 - at, cut: 1300, cutTo: 260, attack: 0.002 })
        }
        return
      case 'clatter': // a milk can, rolling until it is quite sure
        for (let i = 0; i < 7; i++) {
          const at = i * 0.085 + i * i * 0.004
          for (const f of [830, 1370, 2210]) this.tone(f * (1 + r * 0.1 - i * 0.006), 0.16, { wave: 'square', at, vol: 0.12 / (1 + i * 0.35), cut: 4200, attack: 0.002 })
        }
        return this.noise(0.05, { vol: 0.5, cut: 3000, attack: 0.002 })
      case 'flap':
        for (let i = 0; i < 4; i++) this.noise(0.09, { at: i * 0.1, vol: 0.4 - i * 0.07, cut: 500 + r * 300, cutTo: 1500, attack: 0.03 })
        return
      case 'geese': // gack, gack-gack
        for (let i = 0; i < 6; i++) {
          const at = i * 0.17 + (i % 3) * 0.03, f = 400 + ((i * 97) % 150)
          this.tone(f, 0.13, { wave: 'sawtooth', to: f * 1.5, at, vol: 0.32, cut: 1500, q: 2.2 })
          this.tone(f * 1.02, 0.11, { wave: 'square', to: f * 1.3, at: at + 0.02, vol: 0.08, cut: 2600 })
        }
        return
      case 'dog':
        return this.bark()
      case 'whistle':
        for (const at of [0, 0.22]) this.tone(2300, at ? 0.5 : 0.16, { wave: 'sine', to: 2500, at, vol: 0.3 }), this.tone(2330, at ? 0.5 : 0.16, { wave: 'square', to: 2540, at, vol: 0.06, cut: 5000 })
        return
      case 'giggle':
        for (let i = 0; i < 8; i++) this.tone(430 + (i % 3) * 90 - i * 9, 0.09, { wave: 'sawtooth', to: 330 + (i % 3) * 70, at: i * 0.12, vol: 0.3, cut: 1500, q: 1.6 })
        return
      case 'lift': // hau ruck
        this.tone(150, 0.18, { wave: 'sawtooth', to: 190, vol: 0.3, cut: 700, q: 1.6 })
        return this.tone(200, 0.3, { wave: 'sawtooth', to: 120, at: 0.24, vol: 0.36, cut: 800, q: 1.6 })
      case 'refill':
        this.noise(0.35, { vol: 0.16, cut: 500, cutTo: 2400, attack: 0.1 })
        return this.tone(660, 0.2, { wave: 'sine', to: 990, at: 0.15, vol: 0.14 })
      case 'grab':
      case 'caught':
        this.tone(210, 0.2, { wave: 'sawtooth', to: 330, vol: 0.4, cut: 1200, q: 1.5 })
        this.tone(330, 0.34, { wave: 'sawtooth', to: 170, at: 0.2, vol: 0.45, cut: 1300, q: 1.5 })
        return this.noise(0.08, { vol: 0.5, cut: 1800, attack: 0.002 })
      case 'lost':
        return [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, { at: i * 0.22, vol: 0.3, wave: 'triangle' }))
      case 'saved':
        return [392, 494, 587, 784].forEach((f, i) => [1, 1.5].forEach((k) => this.tone(f * k, i === 3 ? 0.7 : 0.16, { at: i * 0.13, vol: 0.2, wave: 'sawtooth', cut: 2400, attack: 0.02 })))
      case 'stolen': // a brass band that has not been to bed
        ;[262, 330, 392, 523, 392, 523].forEach((f, i) => [1, 1.26].forEach((k) => this.tone(f * k, i === 5 ? 1 : 0.15, { at: [0, 0.14, 0.28, 0.42, 0.66, 0.8][i], vol: 0.2, wave: 'sawtooth', cut: 2000, attack: 0.025 })))
        return
      case 'crickets':
        for (let i = 0; i < 5; i++) this.tone(4100 + r * 300, 0.035, { wave: 'sine', at: i * 0.06, vol: 0.06 })
        return
      case 'bell': // the church tower
        for (const [k, a] of [[1, 0.3], [2.02, 0.16], [2.98, 0.1], [0.5, 0.2]]) this.tone(196 * k, 2.2, { wave: 'sine', vol: a, attack: 0.004 })
        return
      case 'tick':
        return this.tone(880, 0.05, { vol: 0.2, wave: 'sine' })
      case 'dawn': // the cock
        ;[[620, 0.12, 0], [780, 0.12, 0.15], [1040, 0.5, 0.3]].forEach(([f, d, at]) => this.tone(f, d, { wave: 'sawtooth', at, to: at > 0.2 ? 560 : f * 1.05, vol: 0.2, cut: 3000 }))
    }
  }
}
export const sound = new NightSound()
export const useMuted = () => useSyncExternalStore(sound.subscribe, () => sound.muted)
