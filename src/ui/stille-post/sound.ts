// A few quiet noises for the reveal, made on the spot. Off until somebody turns them on.
let ctx: AudioContext | null = null
let on = false
try {
  on = localStorage.getItem('sp:sound') === '1'
} catch {
  /* no storage */
}

export const soundOn = () => on

export function setSound(next: boolean) {
  on = next
  try {
    localStorage.setItem('sp:sound', next ? '1' : '0')
  } catch {
    /* no storage */
  }
  if (next) play('horn')
}

function ready(): AudioContext | null {
  if (!on || document.visibilityState === 'hidden') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(c: AudioContext, freq: number, at: number, length: number, type: OscillatorType, loud: number) {
  const osc = c.createOscillator()
  const dull = c.createBiquadFilter()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq * 0.97, at)
  osc.frequency.linearRampToValueAtTime(freq, at + 0.04)
  dull.type = 'lowpass'
  dull.frequency.setValueAtTime(600, at)
  dull.frequency.linearRampToValueAtTime(1700, at + 0.06)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(loud, at + 0.03)
  gain.gain.setValueAtTime(loud, at + length * 0.7)
  gain.gain.linearRampToValueAtTime(0, at + length)
  osc.connect(dull).connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + length)
}

function rustle(c: AudioContext, length: number, freq: number, loud: number) {
  const n = Math.floor(c.sampleRate * length)
  const buf = c.createBuffer(1, n, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) * (Math.random() < 0.3 ? 1 : 0.3)
  const src = c.createBufferSource()
  const band = c.createBiquadFilter()
  const gain = c.createGain()
  src.buffer = buf
  band.type = 'bandpass'
  band.frequency.value = freq
  gain.gain.value = loud
  src.connect(band).connect(gain).connect(c.destination)
  src.start()
}

export function play(what: 'horn' | 'paper' | 'stamp') {
  const c = ready()
  if (!c) return
  const t = c.currentTime + 0.02
  if (what === 'paper') rustle(c, 0.28, 3200, 0.22)
  else if (what === 'stamp') rustle(c, 0.09, 240, 0.9)
  else [[392, 0, 0.16], [523, 0.17, 0.16], [659, 0.34, 0.16], [523, 0.51, 0.42]].forEach(([f, at, l]) => tone(c, f, t + at, l, 'sawtooth', 0.09))
}
