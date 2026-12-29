// The night's noises, made here: nothing to load. What matters is also seen or said.
import { useSyncExternalStore } from 'react'

const KEY = 'sg:rn:muted'
export type Noise = 'step' | 'throw' | 'hit' | 'straw' | 'found' | 'fire' | 'wind' | 'bell' | 'dawn' | 'lost'

class NightSound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private hiss!: AudioBuffer
  private vol = 1
  private pan = 0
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
      if (!window.AudioContext) return
      const c = (this.ctx = new AudioContext())
      this.out = c.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.out.connect(c.createDynamicsCompressor()).connect(c.destination)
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
  private send(src: AudioScheduledSourceNode, at: number, dur: number, vol: number, attack: number, cut: number, cutTo = cut) {
    const c = this.ctx!, t = c.currentTime + at, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner()
    f.frequency.setValueAtTime(cut, t)
    f.frequency.exponentialRampToValueAtTime(cutTo, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * this.vol), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    p.pan.value = this.pan
    src.connect(f).connect(g).connect(p).connect(this.out)
    src.start(t)
    src.stop(t + dur + 0.02)
    return t
  }
  private tone(f: number, to: number, at: number, dur: number, vol: number, wave: OscillatorType = 'sine', attack = 0.01) {
    const o = this.ctx!.createOscillator()
    o.type = wave
    const t = this.send(o, at, dur, vol, attack, 3000)
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(to, t + dur)
  }
  private air(at: number, dur: number, vol: number, cut: number, cutTo = cut, attack = 0.005) {
    const s = this.ctx!.createBufferSource()
    s.buffer = this.hiss
    s.loop = true
    this.send(s, at, dur, vol, attack, cut, cutTo)
  }
  /** `vol` 0 … 1, `pan` -1 (left) … 1. */
  play(kind: Noise, vol = 1, pan = 0) {
    if (this.ctx?.state !== 'running' || this.muted || vol < 0.02) return
    this.vol = vol
    this.pan = Math.max(-1, Math.min(1, pan))
    const r = Math.random()
    switch (kind) {
      case 'step': // the crunch of dry snow
        this.air(0, 0.07, 0.5, 1500 + r * 700, 700)
        return this.air(0.05, 0.06, 0.3, 2200 + r * 500, 900)
      case 'throw':
        return this.air(0, 0.22, 0.4, 500, 2600, 0.06)
      case 'hit':
        this.tone(170, 60, 0, 0.18, 0.8)
        return this.air(0, 0.4, 0.6, 2400, 300)
      case 'straw': // a dry rustle, and somebody less
        for (let i = 0; i < 6; i++) this.air(i * 0.07, 0.08, 0.5 - i * 0.06, 5200 - i * 500, 2400)
        return this.tone(230, 80, 0.05, 0.7, 0.25, 'triangle')
      case 'found':
        return [0, 0.35].forEach((at) => [1, 2.02, 2.98].forEach((k, i) => this.tone(294 * k, 290 * k, at, 1.4, 0.3 / (i + 1))))
      case 'fire':
        this.air(0, 0.7, 0.4, 400, 2200, 0.2)
        return [0.1, 0.24, 0.31, 0.5].forEach((at) => this.air(at, 0.03, 0.5, 4200))
      case 'wind':
        return this.air(0, 4.5, 0.12, 260 + r * 200, 420, 2)
      case 'bell':
        return [1, 2.02, 2.98, 0.5].forEach((k, i) => this.tone(174 * k, 173 * k, 0, 2.6, [0.35, 0.16, 0.1, 0.2][i]))
      case 'dawn':
        return [294, 370, 440, 587].forEach((f, i) => this.tone(f, f, i * 0.18, i === 3 ? 1.4 : 0.4, 0.28, 'triangle', 0.03))
      case 'lost':
        return [294, 277, 220, 147].forEach((f, i) => this.tone(f, f * 0.97, i * 0.26, i === 3 ? 1.6 : 0.4, 0.3, 'triangle', 0.03))
    }
  }
}
export const sound = new NightSound()
export const useMuted = () => useSyncExternalStore(sound.subscribe, () => sound.muted)
