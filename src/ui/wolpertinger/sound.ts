// A church bell, a cock, a bang: all made here, and silent until somebody switches it
// on for their phone in the lobby. One phone in the room is enough.
const KEY = 'sg.wp.sound'
let ctx: AudioContext | null = null

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    // a private window: it just won't be remembered
  }
  if (on) play('bell')
}

/** Browsers only make a noise after a tap; call this from any. */
export function wake() {
  if (!soundOn()) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine', bend?: [number, number][]) {
  const c = ctx!
  const o = c.createOscillator()
  const g = c.createGain()
  const t = c.currentTime + at
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  for (const [when, f] of bend ?? []) o.frequency.linearRampToValueAtTime(f, t + when)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + length + 0.05)
}

function noise(at: number, length: number, volume: number, cut: number) {
  const c = ctx!
  const buf = c.createBuffer(1, c.sampleRate * length, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3
  const src = c.createBufferSource()
  const lp = c.createBiquadFilter()
  const g = c.createGain()
  src.buffer = buf
  lp.type = 'lowpass'
  lp.frequency.value = cut
  g.gain.value = volume
  src.connect(lp).connect(g).connect(c.destination)
  src.start(c.currentTime + at)
}

export type Sound = 'bell' | 'cock' | 'drum' | 'bang' | 'gone'

export function play(s: Sound) {
  if (!soundOn()) return
  wake()
  if (!ctx) return
  if (s === 'bell')
    for (const at of [0, 1.3]) for (const [m, v] of [[1, 0.16], [2.01, 0.09], [2.76, 0.06], [5.4, 0.03]]) tone(196 * m, at, 3.2 / m ** 0.4, v)
  if (s === 'cock')
    for (const [at, a, b, len] of [[0, 520, 760, 0.18], [0.24, 560, 820, 0.18], [0.48, 640, 980, 0.95]])
      tone(a, at, len, 0.07, 'sawtooth', [[len * 0.35, b], [len, a * 0.8]])
  if (s === 'drum') for (let i = 0; i < 14; i++) noise(i * 0.09, 0.14, 0.1 + i * 0.02, 420)
  if (s === 'gone') {
    noise(0, 0.5, 0.5, 260)
    tone(150, 0.1, 1.4, 0.12, 'triangle', [[1.3, 60]])
  }
  if (s === 'bang') {
    noise(0, 0.9, 0.9, 1800)
    tone(90, 0, 0.6, 0.4, 'sine', [[0.5, 35]])
  }
}
