// How sharp the picture is, chosen from how long frames take. No drawing here.

/** Share of the full resolution; the last step also goes without shadows. */
export const LEVELS = [1, 0.8, 0.64, 0.5] as const
const SLOW = 1 / 46, FAST = 1 / 56, WINDOW = 0.45

export class Adapt {
  private sum = 0
  private n = 0
  private good = 0
  /** How often each level was too slow. One more try is fine, a third is not. */
  private failed = LEVELS.map(() => 0)
  private before = 0
  private useless = 0
  private from: number
  private off = false
  constructor(public level = 0, private readonly last: number = LEVELS.length - 1) {
    this.level = this.from = Math.min(last, Math.max(0, level))
  }
  /** Feed every frame; true when `level` has changed. */
  frame(dt: number): boolean {
    // Longer gaps are a switched tab or a phone call, not slow drawing.
    if (this.off || dt <= 0 || dt > 0.25) return false
    this.sum += dt
    if (++this.n < 8 || this.sum < WINDOW) return false
    const avg = this.sum / this.n
    this.sum = this.n = 0
    if (avg > SLOW) {
      this.good = 0
      // Fewer pixels made no difference, twice: something else is holding the frames
      // back (a 30 Hz battery saver, say), so the picture may as well be sharp.
      this.useless = this.before && avg > this.before * 0.93 ? this.useless + 1 : 0
      if (this.useless >= 2) {
        this.off = true
        this.level = this.from
        return true
      }
      this.before = avg
      if (this.level >= this.last) return false
      this.failed[this.level]++
      this.level = Math.min(this.last, this.level + (avg > 1 / 26 ? 2 : 1))
      return true
    }
    this.before = this.useless = 0
    if (avg < FAST) this.good++
    if (this.good < 12 || !this.level || this.failed[this.level - 1] > 1) return false
    // Five smooth seconds: try one step sharper.
    this.good = 0
    this.level--
    return true
  }
}
