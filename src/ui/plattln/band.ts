// The band at the dance, and the sound of slaps. All made in code: the instruments and
// who plays when come from `../music`. The wall clock leads; every bar is placed on the
// audio clock just before it is due, earlier by what the speaker takes, so that several
// phones in one room play together.
import { type Bar, CLAP, type Sheet, type Song } from '../../game/plattln/songs'
import { arrange, type How } from '../music/arrange'
import { Orchestra } from '../music/instruments'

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
  main?.bus.gain.setTargetAtTime(s === 'all' ? BAND : 0, main.ctx.currentTime, 0.05)
}

/** How late this device is, in ms, learnt from how its owner slaps. */
let delay = Math.max(-150, Math.min(300, Number(store.get('delay')) || 0))
export const getDelay = () => delay
export function setDelay(ms: number) {
  delay = Math.round(Math.max(-150, Math.min(300, ms)))
  store.set('delay', String(delay))
}

/** The way to the loudspeaker: the band is pressed together a little, slaps go past that and stay on top. */
export function desk(ctx: BaseAudioContext) {
  const last = ctx.createDynamicsCompressor(), out = ctx.createGain(), squash = ctx.createDynamicsCompressor(), bus = ctx.createGain(), hands = ctx.createGain()
  last.threshold.value = -4
  last.ratio.value = 12
  last.knee.value = 4
  last.attack.value = 0.002
  last.release.value = 0.08
  out.gain.value = 0.88
  last.connect(out).connect(ctx.destination)
  squash.threshold.value = -20
  squash.ratio.value = 3
  squash.connect(last)
  bus.connect(squash)
  hands.gain.value = 1
  hands.connect(last)
  const noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return { ctx, bus, hands, noise }
}
export type Desk = ReturnType<typeof desk>
const BAND = 0.58

let main: Desk | null = null
const live = () => main?.ctx as AudioContext | undefined
/** Browsers only let sound begin with a touch, so this hangs on every one until it works. */
export function wake() {
  if (!main) {
    if (!('AudioContext' in window)) return
    main = desk(new AudioContext({ latencyHint: 'interactive' }))
    main.bus.gain.value = sound === 'all' ? BAND : 0
  }
  if (!awake()) void live()!.resume().catch(() => {})
}
export const awake = () => live()?.state === 'running'

function env(d: Desk, at: number, peak: number, len: number, attack: number) {
  const g = d.ctx.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.setValueAtTime(peak, at + Math.max(attack, len * 0.6))
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  g.connect(d.hands)
  return g
}
function tone(d: Desk, f: number, at: number, len: number, peak: number, type: OscillatorType, end = f, attack = 0.012) {
  const o = d.ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f, at)
  if (end !== f) o.frequency.exponentialRampToValueAtTime(end, at + len)
  o.connect(env(d, at, peak, len, attack))
  o.start(at)
  o.stop(at + len + 0.03)
}
/** A hand landing on something: noise that is loudest at once and dies away, without the sharp top. */
function pat(d: Desk, f: number, at: number, len: number, peak: number, q: number, top: number) {
  const s = d.ctx.createBufferSource(), b = d.ctx.createBiquadFilter(), soft = d.ctx.createBiquadFilter(), g = d.ctx.createGain()
  s.buffer = d.noise
  b.type = 'bandpass'
  b.frequency.value = f
  b.Q.value = q
  soft.type = 'lowpass'
  soft.frequency.value = top
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(peak, at + 0.004)
  g.gain.setTargetAtTime(0, at + 0.004, len / 4)
  s.connect(b).connect(soft).connect(g).connect(d.hands)
  s.start(at, Math.random() * 0.2)
  s.stop(at + len * 1.6)
}
/** The body below it: what makes a pat out of a hiss. */
function thump(d: Desk, f: number, at: number, len: number, peak: number) {
  const o = d.ctx.createOscillator(), g = d.ctx.createGain()
  o.frequency.setValueAtTime(f, at)
  o.frequency.exponentialRampToValueAtTime(f * 0.55, at + len)
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(peak, at + 0.004)
  g.gain.setTargetAtTime(0, at + 0.004, len / 4)
  o.connect(g).connect(d.hands)
  o.start(at)
  o.stop(at + len * 1.6)
}

/** Skin on leather is dull, a shoe is a little harder, hands are brightest. All of them warm: there are hundreds in a song. */
export function strike(d: Desk, at: number, lane: number, good = true, loud = 1) {
  if (!good) return tone(d, 120, at, 0.07, 0.2 * loud, 'triangle', 80, 0.003)
  if (lane === CLAP) {
    // Two hands never land quite together.
    pat(d, 1100, at, 0.07, 0.95 * loud, 0.8, 2800)
    pat(d, 950, at + 0.011, 0.09, 0.8 * loud, 0.8, 2400)
    return thump(d, 260, at, 0.05, 0.16 * loud)
  }
  if (lane === 0 || lane === 3) {
    pat(d, 1250, at, 0.05, 1 * loud, 1, 2800)
    return thump(d, lane ? 330 : 295, at, 0.075, 0.36 * loud)
  }
  pat(d, lane === 1 ? 700 : 820, at, 0.08, 1.35 * loud, 0.7, 2100)
  thump(d, lane === 1 ? 165 : 185, at, 0.1, 0.36 * loud)
}
/** A slap you hear at once. */
export function slap(lane: number, good = true, loud = 1) {
  if (main && awake() && sound !== 'off') strike(main, main.ctx.currentTime, lane, good, loud)
}

// ---------- the tune ----------

/** 2/4 from beginning to end, unlike in a Zwiefacher. */
const isTwo = (s: Song) => ![s.a, s.b].some((t) => t.split('|').some((b) => b.trim().split(/\s+/).length > 6))

/** How the band plays this bar: quieter the first time, and with everybody at the end. */
export function howFor(song: Song, b: Bar): How {
  const { band } = song, again = b.turn > 0
  const lead = (t: Bar['tune']) => (t && b.last && band.last) || (t ? band[t] : undefined) || band.a
  const own = b.notes.length ? lead(b.tune || 'a') : null
  return {
    lead: own,
    next: b.up ? band[b.up.tune] : own,
    second: b.part === 'copy' ? null : band.second,
    twin: b.last ? (own === band.a ? (band.second === own ? 'clarinet' : band.second) : band.a === 'tuba' ? 'flugel' : band.a) : null,
    fill: again || b.last ? band.fill : null,
    drums: b.part === 'show' || b.part === 'watch' ? (b.at % 2 ? null : 'brush') : band.drums,
    pah: band.pah,
    bass: band.bass,
    two: isTwo(song),
    full: b.last,
  }
}

/** Puts one bar on the audio clock. */
export function playBar(o: Orchestra, song: Song, b: Bar, at: number, rng = Math.random) {
  const e = b.slot / 1000
  if (b.part === 'end') {
    // One chord, all together, and off.
    const all = arrange({ ...b, notes: ['c5', '-'], up: undefined }, { ...howFor(song, b), lead: song.band.last ?? song.band.b, drums: song.band.drums })
    for (const h of all) if (h.role === 'pah') o.play({ ...h, v: 1 }, at, e)
    else if (h.at === 0) o.play(h.role === 'tune' ? { ...h, m: 72 + b.key - (b.chord === 'Am' ? 3 : 0) } : h, at, h.len * e)
    return o.shout(b.key + (b.key > 3 ? -5 : 0), at + e * 1.2)
  }
  for (const h of arrange(b, howFor(song, b))) o.play(h, Math.max(0, at + h.at * e + (h.role === 'drum' ? 0 : (rng() - 0.5) * 0.006)), h.len * e)
}

/** Plays a song from wherever it is now. `ms()` is the time in the song. Returns a way to stop. */
export function perform(sheet: Sheet, ms: () => number): () => void {
  let next = 0, gone = 0, base: number | null = null, band: Orchestra | null = null
  const step = () => {
    const ctx = live()
    if (!main || !ctx || !awake()) {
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
    if (!band) band = new Orchestra(ctx, main.bus)
    const lag = (ctx.outputLatency || ctx.baseLatency || 0) * 1000
    while (next < sheet.bars.length && sheet.bars[next].t < ms() + 1300) {
      const b = sheet.bars[next++]
      gone = next
      if (sound === 'all') playBar(band, sheet.song, b, Math.max(ctx.currentTime, (b.t + base - lag) / 1000))
    }
  }
  step()
  const t = setInterval(step, 100)
  return () => {
    clearInterval(t)
    band?.stop(0.25)
  }
}
