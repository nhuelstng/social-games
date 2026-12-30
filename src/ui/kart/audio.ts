// Every sound is synthesised here: no files to load, nothing to license.
import type { DriverId } from '../../game/kart/catalog'
import type { Jukebox } from '../music/jukebox'

type Wave = OscillatorType
interface Tone {
  at?: number
  vol?: number
  wave?: Wave
  /** Glide to this frequency. */
  to?: number
  attack?: number
  /** Low-pass cut-off, or a band-pass when `q` is given. */
  cut?: number
  cutTo?: number
  q?: number
  vibrato?: number
  bus?: 'fx' | 'music'
  pan?: number
}

const KEY = 'sg:kart:muted'
const ENGINE = 'sg:kart:engine'
const PIECE = 'sg:kart:piece'
/** The band that has always been here, two strains in F. Everything else comes from the jukebox. */
export const OOMPAH = 'oompah'
const VOLUME = { music: 'sg:kart:music', fx: 'sg:kart:fx' }
/** Slider position to loudness: ears count in ratios, so the lower half has to do more than half the work. */
const LOUD = { music: 0.9, fx: 1 }
export type Bus = keyof typeof VOLUME
const flag = (key: string) => {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
const level = (key: string, usual: number) => {
  try {
    const v = parseFloat(localStorage.getItem(key) ?? '')
    return v >= 0 && v <= 1 ? v : usual
  } catch {
    return usual
  }
}
const keep = (key: string, v: number | string) => {
  try {
    localStorage.setItem(key, String(v))
  } catch {
    /* private window */
  }
}
const word = (key: string, usual: string) => {
  try {
    return localStorage.getItem(key) ?? usual
  } catch {
    return usual
  }
}
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

// Two eight-bar strains in F, four quavers a bar; 0 holds the note before.
const CHORDS = [5, 5, 0, 0, 0, 0, 5, 5, 10, 10, 5, 5, 0, 0, 5, 5]
const TUNE = [
  [72, 69, 65, 69], [72, 0, 74, 72], [70, 67, 64, 67], [70, 0, 72, 70], [67, 70, 74, 70], [67, 0, 64, 60], [65, 69, 72, 69], [65, 0, 0, 60],
  [62, 65, 70, 65], [74, 0, 72, 70], [69, 72, 77, 72], [69, 0, 65, 69], [67, 70, 72, 76], [79, 0, 76, 72], [77, 72, 69, 72], [65, 0, 0, 0],
]

export class Sound {
  private ctx: AudioContext | null = null
  private fx!: GainNode
  private music!: GainNode
  private out!: GainNode
  private hiss!: AudioBuffer
  private motor: { osc: OscillatorNode; sub: OscillatorNode; lfo: OscillatorNode; gain: GainNode; slide: GainNode; stop: () => void } | null = null
  private beat = 0
  private nextAt = 0
  private bandAt = 0
  playing = false
  hurry = false
  muted = flag(KEY)
  /** The putt-putt of my own engine. Off unless someone asks for it: it runs all race long. */
  engine = flag(ENGINE)
  /** 0 … 1, as set by whoever holds this device. */
  readonly volume: Record<Bus, number> = { music: level(VOLUME.music, 0.6), fx: level(VOLUME.fx, 1) }
  /** What the music is: `oompah`, or a choice for the jukebox. */
  piece = word(PIECE, OOMPAH)
  private juke: Jukebox | null = null
  private fetching = false
  private tasting: ReturnType<typeof setInterval> | undefined
  private tasteTill = 0
  /** Counts up with every change of a setting, for `useSound`. */
  changes = 0
  private listeners = new Set<() => void>()
  subscribe = (f: () => void) => (this.listeners.add(f), () => void this.listeners.delete(f))
  private changed() {
    this.changes++
    this.listeners.forEach((f) => f())
  }

  /** Browsers only allow sound after a tap: call this from tap and key handlers. */
  unlock = () => {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      const c = (this.ctx = new AC())
      const press = c.createDynamicsCompressor()
      this.out = c.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.fx = c.createGain()
      this.music = c.createGain()
      for (const b of ['music', 'fx'] as const) this[b].gain.value = this.loud(b)
      this.fx.connect(this.out)
      this.music.connect(this.out)
      this.out.connect(press).connect(c.destination)
      this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const d = this.hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }
  get ready() {
    return this.ctx?.state === 'running'
  }
  setMuted(m: boolean) {
    this.muted = m
    keep(KEY, +m)
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.03)
    this.changed()
  }
  private loud(b: Bus) {
    return LOUD[b] * this.volume[b] ** 2
  }
  /** Turning a slider also ends the silence, or it would seem broken. */
  setVolume(b: Bus, v: number) {
    this.volume[b] = Math.max(0, Math.min(1, v))
    keep(VOLUME[b], this.volume[b])
    if (this.ctx) this[b].gain.setTargetAtTime(this.loud(b), this.ctx.currentTime, 0.03)
    if (this.muted && v > 0) this.setMuted(false)
    this.changed()
    this.taste(b)
  }
  setPiece(p: string) {
    this.piece = p
    keep(PIECE, p)
    if (this.muted) this.setMuted(false)
    this.changed()
    if (p === OOMPAH) this.juke?.stop()
    this.tasteTill = 0
    this.taste('music')
  }
  /** Keeps the jukebox playing. It is fetched the first time somebody asks for it. */
  private jukebox() {
    if (this.juke) {
      this.juke.pace = this.hurry ? 1.15 : 1
      this.juke.play(this.piece, 'kart')
      return this.juke.tick(0.6)
    }
    if (this.fetching) return
    this.fetching = true
    void import('../music/jukebox').then(({ Jukebox: J }) => {
      // The band is thicker than two voices and a tuba: as loud as the oompah it stays below horns and bells.
      const softer = this.ctx!.createGain()
      softer.gain.value = 0.65
      softer.connect(this.music)
      this.juke = new J(this.ctx!, softer, false)
    }, () => {}).finally(() => (this.fetching = false))
  }
  /** Something to judge the volume by when nothing is playing. */
  private taste(b: Bus) {
    const t = this.ctx?.currentTime ?? 0
    if (!this.ready || t < this.tasteTill || !this.volume[b] || (b === 'music' && this.playing)) return
    this.tasteTill = t + (b === 'music' ? 1.9 : 0.4)
    if (b === 'fx') return this.bell(1)
    if (this.piece !== OOMPAH) {
      this.tasteTill = 0
      clearInterval(this.tasting)
      const till = Date.now() + 5000
      this.tasting = setInterval(() => {
        if (!this.playing && Date.now() < till && this.piece !== OOMPAH) return this.jukebox()
        clearInterval(this.tasting)
        if (!this.playing) this.juke?.stop()
      }, 100)
      return
    }
    this.nextAt = 0
    this.beat = 0
    this.oompah(t, 1.9)
    this.beat = 0
    this.nextAt = 0
  }
  setEngine(on: boolean) {
    this.engine = on
    keep(ENGINE, +on)
    this.changed()
  }
  sleep(on: boolean) {
    if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {})
  }

  // ---------- building blocks ----------

  private chain(src: AudioNode, dur: number, o: Tone): { t: number; g: GainNode } {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), g = c.createGain(), vol = o.vol ?? 0.3
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + (o.attack ?? 0.008))
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    let last: AudioNode = src
    if (o.cut) {
      const f = c.createBiquadFilter()
      f.type = o.q ? 'bandpass' : 'lowpass'
      f.Q.value = o.q ?? 0.7
      f.frequency.setValueAtTime(o.cut, t)
      if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + dur)
      last = last.connect(f)
    }
    last = last.connect(g)
    if (o.pan && c.createStereoPanner) {
      const p = c.createStereoPanner()
      p.pan.value = Math.max(-1, Math.min(1, o.pan))
      last = last.connect(p)
    }
    last.connect(o.bus === 'music' ? this.music : this.fx)
    return { t, g }
  }
  private tone(f: number, dur: number, o: Tone = {}) {
    if (!this.ready) return
    const c = this.ctx!, osc = c.createOscillator()
    osc.type = o.wave ?? 'triangle'
    const { t } = this.chain(osc, dur, o)
    osc.frequency.setValueAtTime(f, t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur * 0.9)
    if (o.vibrato) {
      const v = c.createOscillator(), d = c.createGain()
      v.frequency.value = 6.5
      d.gain.value = f * o.vibrato
      v.connect(d).connect(osc.frequency)
      v.start(t)
      v.stop(t + dur)
    }
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }
  private noise(dur: number, o: Tone = {}) {
    if (!this.ready) return
    const s = this.ctx!.createBufferSource()
    s.buffer = this.hiss
    s.loop = true
    const { t } = this.chain(s, dur, o)
    s.start(t, Math.random() * 0.8)
    s.stop(t + dur + 0.02)
  }
  /** Bright, slightly late attack: reads as brass even on a phone speaker. */
  private brass(midi: number, dur: number, o: Tone = {}) {
    const f = hz(midi)
    this.tone(f, dur, { wave: 'sawtooth', attack: 0.03, cut: f * 5, cutTo: f * 2, ...o })
  }

  // ---------- voices ----------

  voice(d: DriverId, vol = 1, pan = 0) {
    const v = (x: number) => x * vol
    switch (d) {
      case 'zenzi': // moo
        this.tone(118, 1.05, { wave: 'sawtooth', to: 92, vol: v(0.5), attack: 0.12, cut: 260, cutTo: 620, vibrato: 0.02, pan })
        return this.tone(236, 0.95, { wave: 'triangle', to: 186, vol: v(0.25), attack: 0.16, pan })
      case 'wolpi': // half rabbit, half duck: chatters
        for (let i = 0; i < 6; i++) this.tone(700 + (i % 2) * 520 + i * 40, 0.07, { wave: 'square', at: i * 0.07, vol: v(0.13), cut: 2200, pan })
        return
      case 'alte': // oink oink
        for (const at of [0, 0.2]) {
          this.tone(150, 0.16, { wave: 'sawtooth', to: 330, at, vol: v(0.5), cut: 1100, q: 3, pan })
          this.noise(0.15, { at, vol: v(0.4), cut: 900, cutTo: 1600, q: 4, pan })
        }
        return
      case 'waldi': // wuff wuff
        for (const at of [0, 0.19]) {
          this.tone(520, 0.12, { wave: 'sawtooth', to: 190, at, vol: v(0.55), cut: 1300, q: 1.5, pan })
          this.noise(0.07, { at, vol: v(0.25), cut: 1500, q: 1, pan })
        }
        return
      case 'kramperl': // cackle
        for (let i = 0; i < 6; i++) this.tone(330 - i * 24, 0.1, { wave: 'sawtooth', to: 240 - i * 20, at: i * 0.11, vol: v(0.42), cut: 900, q: 2, pan })
        return
      case 'mankei': // marmot alarm whistle
        this.tone(2500, 0.16, { wave: 'sine', to: 3500, vol: v(0.28), pan })
        return this.tone(2700, 0.2, { wave: 'sine', to: 3700, at: 0.22, vol: v(0.28), pan })
      case 'sepp':
        return this.yodel(vol, pan)
      case 'kini': // his own fanfare, slightly flat
        ;[65, 65, 72, 69].forEach((n, i) => this.brass(n + 5, i === 3 ? 0.4 : 0.13, { at: i * 0.12, vol: v(0.22), pan }))
        return this.brass(68.6, 0.4, { at: 0.36, vol: v(0.14), pan })
      case 'maggus': // imperial flourish, then the shutter of his own camera
        ;[60, 64, 67, 72].forEach((n, i) => [n, n - 12].forEach((q) => this.brass(q, i === 3 ? 0.5 : 0.11, { at: i * 0.1, vol: v(0.2), pan })))
        for (const at of [0.72, 0.8]) this.noise(0.035, { at, vol: v(0.5), attack: 0.002, cut: 4200, q: 2, pan })
        return
      case 'sechzger': // two hoarse syllables and the claps after them
        ;[[0, 196, 0.2], [0.24, 165, 0.34]].forEach(([at, f, d]) => [1, 1.02, 1.5].forEach((k) => this.tone(f * k, d, { wave: 'sawtooth', to: f * k * 0.93, at, vol: v(0.2), attack: 0.03, cut: 900, q: 1.2, pan })))
        for (const at of [0.68, 0.84, 0.94]) this.noise(0.06, { at, vol: v(0.55), attack: 0.002, cut: 1500, q: 1.2, pan })
        return
      case 'justus': // a call is coming in, he takes it
        ;[88, 84, 88, 91].forEach((n, i) => this.tone(hz(n), 0.12, { wave: 'sine', at: i * 0.09, vol: v(0.2), pan }))
        return this.tone(205, 0.42, { wave: 'sawtooth', to: 128, at: 0.42, vol: v(0.4), attack: 0.04, cut: 700, cutTo: 420, q: 1.6, pan })
      case 'bedienung': // out of the way, and the glasses agree
        this.tone(560, 0.17, { wave: 'sawtooth', to: 700, vol: v(0.34), attack: 0.02, cut: 1700, q: 1.3, pan })
        this.tone(740, 0.36, { wave: 'sawtooth', to: 520, at: 0.19, vol: v(0.38), attack: 0.02, cut: 1900, q: 1.3, vibrato: 0.02, pan })
        for (let i = 0; i < 4; i++) this.tone(2100 + ((i * 370) % 900), 0.3, { wave: 'sine', at: 0.1 + i * 0.11, vol: v(0.09), attack: 0.002, pan })
        return
      case 'preiss': // moin
        this.tone(170, 0.42, { wave: 'sawtooth', to: 262, vol: v(0.42), attack: 0.06, cut: 480, cutTo: 1700, q: 1.8, pan })
        return this.noise(0.04, { at: 0.55, vol: v(0.4), attack: 0.002, cut: 4000, q: 2, pan })
      case 'frater': // plainsong, until the beer comes up
        ;[50, 52, 53, 52].forEach((n, i) => [n, n + 7].forEach((q) => this.tone(hz(q), i === 3 ? 0.45 : 0.24, { wave: 'triangle', at: i * 0.2, vol: v(0.3), attack: 0.05, cut: 900, vibrato: 0.012, pan })))
        return this.tone(260, 0.09, { wave: 'square', to: 620, at: 1.12, vol: v(0.22), cut: 1300, pan })
      case 'oachkatzl': // chatters at you from a branch
        for (let i = 0; i < 9; i++) this.tone(1500 - i * 45, 0.045, { wave: 'square', to: 950, at: i * 0.055 + (i > 4 ? 0.08 : 0), vol: v(0.14), cut: 3200, pan })
        return
      case 'oma': // tz, tz, tz. Naa.
        for (const at of [0, 0.15, 0.3]) this.noise(0.05, { at, vol: v(0.5), attack: 0.002, cut: 5200, q: 2, pan })
        return this.tone(430, 0.5, { wave: 'triangle', to: 300, at: 0.48, vol: v(0.4), attack: 0.03, cut: 1500, vibrato: 0.035, pan })
    }
  }
  yodel(vol = 1, pan = 0) {
    // chest – head – chest – head: ho-la-re-i-di-ri
    ;[60, 69, 64, 72, 69, 76, 72].forEach((n, i) =>
      this.tone(hz(n), i === 6 ? 0.55 : 0.13, { wave: i % 2 ? 'triangle' : 'sawtooth', at: i * 0.115, vol: 0.3 * vol, cut: i % 2 ? 3000 : 1300, vibrato: i === 6 ? 0.025 : 0, pan }),
    )
  }

  // ---------- things that happen ----------

  bell(size: 1 | 2 | 3, vol = 1, pan = 0) {
    const f = [820, 690, 540][size - 1]
    for (const [k, a] of [[1, 0.3], [1.48, 0.22], [2.1, 0.08]]) this.tone(f * k, 0.18 + size * 0.14, { wave: 'square', vol: a * vol * 0.6, attack: 0.002, cut: f * 3.2, q: 1.2, pan })
  }
  clang(vol = 1, pan = 0) {
    for (const [f, a] of [[262, 0.4], [391, 0.35], [548, 0.3], [820, 0.2]]) this.tone(f, 2, { wave: 'square', vol: a * vol * 0.8, attack: 0.002, cut: 1800, q: 0.8, pan })
    this.noise(0.08, { vol: 0.5 * vol, cut: 3000, pan })
  }
  /** A fuse, a bang, and off it goes. */
  fuse(vol = 1, pan = 0) {
    this.noise(0.3, { vol: 0.3 * vol, attack: 0.02, cut: 6000, q: 2, pan })
    this.noise(2.2, { at: 0.12, vol: 0.7 * vol, attack: 0.03, cut: 500, cutTo: 3400, q: 0.8, pan })
    this.tone(90, 1.6, { wave: 'sawtooth', at: 0.12, to: 420, vol: 0.2 * vol, attack: 0.02, cut: 1400, pan })
  }
  hop() {
    this.tone(190, 0.13, { wave: 'sine', to: 430, vol: 0.3 })
  }
  /** Springs under the hay. */
  boing() {
    this.tone(120, 0.5, { wave: 'triangle', to: 520, vol: 0.4, vibrato: 0.12 })
    this.noise(0.12, { vol: 0.25, cut: 2400 })
  }
  /** Somebody goes over the edge. */
  fall() {
    this.tone(980, 0.9, { wave: 'sine', to: 130, vol: 0.3, vibrato: 0.03 })
  }
  /** Into water, beer or whey. */
  splash() {
    this.noise(0.7, { vol: 0.75, attack: 0.01, cut: 3400, cutTo: 350 })
    this.tone(320, 0.25, { wave: 'sine', to: 70, vol: 0.5 })
    for (let i = 0; i < 5; i++) this.tone(260 + Math.random() * 400, 0.08, { wave: 'sine', to: 800, at: 0.25 + i * 0.09, vol: 0.14 })
  }
  /** The reel of a fishing rod, and a sigh from above. */
  reel() {
    for (let i = 0; i < 14; i++) this.tone(1500 + i * 45, 0.025, { wave: 'square', at: i * 0.06, vol: 0.06 })
    this.tone(330, 0.5, { wave: 'sawtooth', to: 220, at: 0.25, vol: 0.12, cut: 900, vibrato: 0.05 })
  }
  /** Soft ground takes hold of the wheels. */
  squelch() {
    this.noise(0.3, { vol: 0.5, attack: 0.03, cut: 420, cutTo: 160 })
    this.tone(120, 0.22, { wave: 'sine', to: 65, vol: 0.4 })
  }
  gust() {
    this.noise(1.9, { vol: 0.3, attack: 0.7, cut: 420, cutTo: 1100, q: 2.5 })
  }
  bark(vol = 1, pan = 0) {
    for (const at of [0, 0.19]) {
      this.tone(420, 0.12, { wave: 'sawtooth', to: 210, at, vol: 0.4 * vol, cut: 1700, pan })
      this.noise(0.07, { at, vol: 0.3 * vol, cut: 1500, q: 1, pan })
    }
  }
  crow(vol = 1, pan = 0) {
    ;[[620, 0.12, 0], [780, 0.12, 0.15], [1040, 0.5, 0.3]].forEach(([f, d, at]) => this.tone(f, d, { wave: 'sawtooth', at, to: at > 0.2 ? 560 : f * 1.05, vol: 0.2 * vol, cut: 3000, vibrato: 0.05, pan }))
  }
  whip(vol = 1, pan = 0) {
    this.noise(0.22, { vol: 0.25 * vol, attack: 0.16, cut: 700, cutTo: 3500, q: 2, pan })
    this.noise(0.05, { at: 0.22, vol: 1 * vol, attack: 0.001, cut: 7000, cutTo: 2500, pan })
  }
  /** Wood on wood, or a fist on the table. */
  crack() {
    this.noise(0.06, { vol: 0.8, attack: 0.002, cut: 3200, cutTo: 700 })
    this.tone(150, 0.3, { wave: 'sine', to: 42, vol: 0.8 })
  }
  /** Car horns, none of them in tune. */
  honk() {
    for (const [f, at, d] of [[311, 0, 0.5], [392, 0.02, 0.5], [277, 0.3, 0.7], [370, 0.34, 0.6]]) this.tone(f, d, { wave: 'sawtooth', at, vol: 0.22, attack: 0.01, cut: 1500, q: 1 })
  }
  /** Tatü tata. */
  siren() {
    ;[69, 74, 69, 74].forEach((n, i) => this.tone(hz(n), 0.34, { wave: 'square', at: i * 0.36, vol: 0.13, attack: 0.02, cut: 1900, q: 0.8 }))
  }
  boom() {
    this.noise(1.5, { vol: 1, attack: 0.004, cut: 1500, cutTo: 90 })
    this.tone(95, 1.1, { wave: 'sine', to: 28, vol: 0.9 })
    for (let i = 0; i < 6; i++) this.noise(0.08, { at: 0.35 + i * 0.13, vol: 0.25, cut: 900, cutTo: 300 })
  }
  cheer() {
    this.noise(1.6, { vol: 0.3, attack: 0.25, cut: 1300, q: 0.7 })
    ;[72, 77, 81].forEach((m, i) => this.brass(m, 0.2, { at: i * 0.1, vol: 0.2 }))
  }
  land(vol = 1) {
    this.tone(130, 0.2, { wave: 'sine', to: 46, vol: 0.6 * vol })
    this.noise(0.1, { vol: 0.3 * vol, cut: 500 })
  }
  fence() {
    this.tone(210, 0.09, { wave: 'square', to: 120, vol: 0.28, cut: 900 })
    this.noise(0.07, { vol: 0.4, cut: 1400, q: 1 })
  }
  bump() {
    this.tone(160, 0.14, { wave: 'triangle', to: 80, vol: 0.55 })
    this.tone(520, 0.08, { wave: 'square', vol: 0.08, cut: 1600 })
  }
  whoosh(long = false, vol = 1, pan = 0) {
    this.noise(long ? 1.6 : 0.55, { vol: 0.4 * vol, attack: 0.08, cut: 500, cutTo: 2600, q: 1.2, pan })
  }
  splat(vol = 1, pan = 0) {
    this.noise(0.22, { vol: 0.7 * vol, cut: 2200, cutTo: 200, pan })
    this.tone(210, 0.2, { wave: 'sine', to: 55, vol: 0.6 * vol, pan })
  }
  /** Slide whistle for a spin. */
  spin(vol = 1, pan = 0) {
    this.tone(1350, 0.85, { wave: 'sine', to: 210, vol: 0.22 * vol, vibrato: 0.06, pan })
  }
  sneeze(vol = 1, pan = 0) {
    this.noise(0.26, { vol: 0.16 * vol, attack: 0.2, cut: 700, cutTo: 2400, q: 2, pan })
    this.noise(0.24, { at: 0.27, vol: 0.75 * vol, attack: 0.004, cut: 5200, cutTo: 1500, q: 0.8, pan })
    this.tone(420, 0.2, { wave: 'sawtooth', at: 0.27, to: 200, vol: 0.25 * vol, cut: 1500, pan })
  }
  prost(vol = 1, pan = 0) {
    this.tone(2100, 0.5, { wave: 'sine', vol: 0.16 * vol, attack: 0.002, pan })
    this.tone(2790, 0.4, { wave: 'sine', vol: 0.1 * vol, attack: 0.002, pan })
    for (let i = 0; i < 7; i++) this.tone(300 + Math.random() * 500, 0.06, { wave: 'sine', to: 900, at: 0.15 + i * 0.07, vol: 0.14 * vol, pan })
  }
  throwIt(vol = 1, pan = 0) {
    this.noise(0.18, { vol: 0.35 * vol, cut: 900, cutTo: 2600, q: 1.5, pan })
    this.tone(240, 0.16, { wave: 'sine', to: 560, vol: 0.2 * vol, pan })
  }
  flower(n: number) {
    this.tone(hz(72 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][Math.min(9, n)]), 0.22, { wave: 'sine', vol: 0.22 })
  }
  tick() {
    this.tone(1100, 0.03, { wave: 'square', vol: 0.05 })
  }
  gotItem() {
    this.tone(hz(77), 0.12, { vol: 0.22 })
    this.tone(hz(84), 0.25, { at: 0.09, vol: 0.22 })
  }
  /** Tuba for "Oans, zwoa, drei", the whole band for "go". */
  count(n: number) {
    if (n > 0) return this.brass(41, 0.32, { vol: 0.7 })
    for (const m of [53, 60, 65, 69, 77]) this.brass(m, 0.7, { vol: 0.2 })
  }
  lap(last: boolean) {
    ;(last ? [65, 69, 72, 77, 72, 77] : [69, 72, 77]).forEach((m, i) => this.brass(m, 0.16, { at: i * 0.1, vol: 0.25 }))
  }
  finish(place: number) {
    if (place < 3) [65, 65, 65, 69, 72, 69, 72, 77].forEach((m, i) => [m, m - 5].forEach((q) => this.brass(q, i === 7 ? 0.9 : 0.15, { at: [0, 0.12, 0.24, 0.36, 0.54, 0.72, 0.84, 1][i], vol: 0.2 })))
    else [65, 64, 63, 62].forEach((m, i) => this.brass(m - 12, i === 3 ? 0.9 : 0.24, { at: i * 0.26, vol: 0.35, vibrato: i === 3 ? 0.03 : 0 }))
    this.noise(2.6, { vol: 0.2, attack: 0.5, cut: 1300, q: 0.6 })
  }

  // ---------- every frame ----------

  drive(o: { v: number; drift: boolean; boost: boolean; deep: boolean; on: boolean; band: number }) {
    if (!this.ready) return
    const c = this.ctx!, t = c.currentTime
    if (!this.motor && o.on) {
      const osc = c.createOscillator(), sub = c.createOscillator(), lfo = c.createOscillator(), depth = c.createGain(), putt = c.createGain(), low = c.createBiquadFilter(), gain = c.createGain()
      osc.type = 'sawtooth'
      sub.type = 'square'
      lfo.type = 'square'
      depth.gain.value = 0.42
      putt.gain.value = 0.55
      low.type = 'lowpass'
      low.frequency.value = 620
      gain.gain.value = 0
      // Round off the edges of the putt-putt: hard switching clicks.
      const soft = c.createBiquadFilter()
      soft.type = 'lowpass'
      soft.frequency.value = 70
      lfo.connect(soft).connect(depth).connect(putt.gain)
      osc.connect(low)
      sub.connect(low)
      low.connect(putt).connect(gain).connect(this.fx)
      const n = c.createBufferSource(), band = c.createBiquadFilter(), slide = c.createGain()
      n.buffer = this.hiss
      n.loop = true
      band.type = 'bandpass'
      band.frequency.value = 1900
      band.Q.value = 0.9
      slide.gain.value = 0
      n.connect(band).connect(slide).connect(this.fx)
      const all = [osc, sub, lfo, n]
      all.forEach((x) => x.start())
      this.motor = { osc, sub, lfo, gain, slide, stop: () => all.forEach((x) => x.stop()) }
    }
    const m = this.motor
    if (m) {
      const f = (o.deep ? 34 : 52) + o.v * (o.deep ? 1.7 : 2.6) + (o.boost ? 26 : 0)
      m.osc.frequency.setTargetAtTime(f, t, 0.05)
      m.sub.frequency.setTargetAtTime(f / 2, t, 0.05)
      m.lfo.frequency.setTargetAtTime(5 + o.v * (o.deep ? 0.34 : 0.62), t, 0.05)
      m.gain.gain.setTargetAtTime(o.on && this.engine ? 0.17 : 0, t, 0.08)
      m.slide.gain.setTargetAtTime(o.on && o.drift ? 0.075 : 0, t, 0.04)
    }
    // A brass band on the road gets louder the closer it comes.
    if (o.band > 0.02 && t > this.bandAt) {
      const n = Math.round(t / 0.19) % 4
      this.bandAt = t + 0.19
      if (n % 2 === 0) this.brass(n ? 36 : 41, 0.17, { vol: 0.75 * o.band })
      else for (const q of [60, 65, 69]) this.brass(q, 0.09, { vol: 0.2 * o.band })
    }
    if (this.playing && this.volume.music) this.piece === OOMPAH ? this.oompah(t) : this.jukebox()
  }

  /** Schedules the next stretch of the polka a little ahead of time. */
  private oompah(t: number, ahead = 0.25) {
    if (this.nextAt < t - 0.5) this.nextAt = t + 0.05
    while (this.nextAt < t + ahead) {
      const q = 60 / (this.hurry ? 148 : 122) / 2, bar = Math.floor(this.beat / 4) % 16, n = this.beat % 4, at = this.nextAt - t, up = this.hurry ? 2 : 0
      const root = CHORDS[bar] + 36 + up
      const o = { at, bus: 'music' as const }
      if (n % 2 === 0) this.brass(n === 0 ? root : root + (CHORDS[bar] === 0 ? -5 : 7) - (CHORDS[bar] > 0 ? 12 : 0), q * 1.4, { ...o, vol: 0.85 })
      else {
        const third = CHORDS[bar] === 0 ? [24, 28, 34] : [24, 28, 31]
        for (const k of third) this.brass(root + k, q * 0.6, { ...o, vol: 0.13 })
        this.noise(0.05, { ...o, vol: 0.14, cut: 6000 })
      }
      const m = TUNE[bar][n]
      if (m) {
        const hold = TUNE[bar][n + 1] === 0 ? 1.9 : 0.95
        this.tone(hz(m + up), q * hold, { ...o, wave: 'square', vol: 0.13, attack: 0.015, cut: 2600, vibrato: hold > 1 ? 0.008 : 0 })
        if (this.beat % 128 >= 64) this.tone(hz(m + up + 12), q * hold, { ...o, wave: 'triangle', vol: 0.12 })
      }
      this.beat++
      this.nextAt += q
    }
  }

  stopRace() {
    this.juke?.stop()
    this.playing = false
    this.hurry = false
    this.beat = 0
    this.motor?.stop()
    this.motor = null
  }
}

/** One for the whole visit: the permission a tap gives belongs to the context. */
export const sound = new Sound()
