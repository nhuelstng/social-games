// A fist on a beer table and a card on wood. Off until somebody switches it on, per device.
import { useState } from 'react'

const KEY = 'sg-watten-sound'
let on = false
try {
  on = localStorage.getItem(KEY) === '1'
} catch {
  // private window: stays off
}
let ctx: AudioContext | null = null

function hit(freq: number, length: number, volume: number, delay = 0) {
  if (!on) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + delay, tone = ctx.createOscillator(), gain = ctx.createGain()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(freq, t)
    tone.frequency.exponentialRampToValueAtTime(freq * 0.45, t + length)
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + length)
    tone.connect(gain).connect(ctx.destination)
    tone.start(t)
    tone.stop(t + length)
  } catch {
    // no sound here, then
  }
}
export const cardSound = () => hit(420, 0.07, 0.25)
export function bidSound() {
  hit(150, 0.22, 0.9)
  hit(130, 0.26, 0.9, 0.16)
  if (on) navigator.vibrate?.([60, 60, 90])
}
export const winSound = () => [330, 415, 495, 660].forEach((f, i) => hit(f * 1.4, 0.3, 0.3, i * 0.11))

export function useSound(): [boolean, () => void] {
  const [state, set] = useState(on)
  return [state, () => {
    on = !on
    set(on)
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {
      // remembered until reload, that is all
    }
    cardSound()
  }]
}
