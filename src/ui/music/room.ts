// Music in a room: on or off, how loud, and what. Everybody decides for their own
// device, and nothing of it travels. This part comes with the page, so it is small; the
// band itself is only fetched when somebody wants to hear it.
import type { Jukebox } from './jukebox'

const KEY = { on: 'sg:music:on', choice: 'sg:music:choice', volume: 'sg:music:volume' }
const get = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const keep = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* just for this visit */
  }
}

export class RoomMusic {
  /** Off until somebody turns it on: most of these games are for people who talk. */
  on = get(KEY.on) === '1'
  /** `auto` = what suits the game, `any`, a style, or a piece. */
  choice = get(KEY.choice) ?? 'auto'
  /** 0 to 1. */
  volume = ((v) => (v >= 0 && v <= 1 ? v : 0.5))(parseFloat(get(KEY.volume) ?? ''))
  /** Name of what is playing. */
  playing: string | null = null
  private game: string | null = null
  private ctx: AudioContext | null = null
  private gain: GainNode | null = null
  private box: Jukebox | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private leaving: ReturnType<typeof setTimeout> | undefined

  changes = 0
  private listeners = new Set<() => void>()
  subscribe = (f: () => void) => (this.listeners.add(f), () => void this.listeners.delete(f))
  private changed() {
    this.changes++
    this.listeners.forEach((f) => f())
  }

  setOn(on: boolean) {
    this.on = on
    keep(KEY.on, on ? '1' : '0')
    this.wake()
    this.sync()
    this.changed()
  }
  setChoice(c: string) {
    this.choice = c
    keep(KEY.choice, c)
    this.sync()
    this.changed()
  }
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    keep(KEY.volume, String(this.volume))
    if (this.ctx) this.gain?.gain.setTargetAtTime(this.loud(), this.ctx.currentTime, 0.05)
    this.changed()
  }
  /** Ears count in ratios. Even at the top it stays below bells, slaps and voices. */
  private loud() {
    return 0.6 * this.volume ** 2
  }
  skip() {
    this.box?.skip()
  }

  enter(game: string) {
    clearTimeout(this.leaving)
    this.game = game
    this.sync()
  }
  /** Leaving has a moment's grace: a screen that is only being swapped comes right back. */
  leave() {
    clearTimeout(this.leaving)
    this.leaving = setTimeout(() => {
      this.game = null
      this.sync()
    }, 250)
  }

  /** Browsers only let sound begin with a touch, so every touch in the room comes here. */
  wake = () => {
    if (!this.on || !this.game || document.hidden) return
    if (!this.ctx) {
      if (!('AudioContext' in window)) return
      this.ctx = new AudioContext({ latencyHint: 'playback' })
      const press = this.ctx.createDynamicsCompressor()
      press.threshold.value = -18
      press.ratio.value = 3
      press.connect(this.ctx.destination)
      this.gain = this.ctx.createGain()
      this.gain.gain.value = this.loud()
      this.gain.connect(press)
      this.sync()
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }
  hide = () => {
    if (document.hidden) void this.ctx?.suspend().catch(() => {})
    else this.wake()
  }

  /** Makes what is heard match what is wanted. */
  private sync() {
    const { game } = this
    if (this.on && game && this.ctx) {
      if (!this.box) {
        void import('./jukebox').then(({ Jukebox }) => {
          if (this.box) return
          this.box = new Jukebox(this.ctx!, this.gain!)
          this.box.onPiece = () => {
            this.playing = this.box!.piece?.name ?? null
            this.changed()
          }
          this.sync()
        }, () => {})
        return
      }
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {})
      this.box.play(this.choice, game)
      this.timer ??= setInterval(() => this.ctx?.state === 'running' && this.box?.tick(), 250)
    } else if (this.box) {
      this.box.stop()
      clearInterval(this.timer)
      this.timer = undefined
      // An audio clock that stands still costs nothing.
      setTimeout(() => !this.timer && void this.ctx?.suspend().catch(() => {}), 600)
    }
  }
}
export const roomMusic = new RoomMusic()
