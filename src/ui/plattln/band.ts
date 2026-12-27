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
function hiss(d: Desk, f: number, at: number, len: number, peak: number, q: number) {
  const s = d.ctx.createBufferSource(), b = d.ctx.createBiquadFilter()
  s.buffer = d.noise
  b.type = 'bandpass'
  b.frequency.value = f
  b.Q.value = q
  s.connect(b).connect(env(d, at, peak, len, 0.002))
  s.start(at, Math.random() * 0.2)
  s.stop(at + len + 0.03)
}

/** Skin on leather is dull, a shoe is hard, hands are bright. */
export function strike(d: Desk, at: number, lane: number, good = true, loud = 1) {
  if (!good) return tone(d, 120, at, 0.07, 0.2 * loud, 'triangle', 80, 0.003)
  if (lane === CLAP) return [0, 0.009].forEach((late) => hiss(d, 1700, at + late, 0.09, 0.9 * loud, 0.9))
  if (lane === 0 || lane === 3) {
    hiss(d, 2600, at, 0.035, 0.6 * loud, 1.4)
    return tone(d, lane ? 420 : 380, at, 0.06, 0.45 * loud, 'triangle', 200, 0.002)
  }
  hiss(d, lane === 1 ? 850 : 1000, at, 0.07, 0.95 * loud, 0.8)
  tone(d, 170, at, 0.06, 0.4 * loud, 'sine', 90, 0.002)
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
