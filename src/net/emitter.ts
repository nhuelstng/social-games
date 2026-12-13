export class Emitter<A extends unknown[]> {
  private fns = new Set<(...a: A) => void>()
  on(fn: (...a: A) => void) {
    this.fns.add(fn)
    return () => void this.fns.delete(fn)
  }
  emit(...a: A) {
    for (const fn of [...this.fns]) fn(...a)
  }
  clear() {
    this.fns.clear()
  }
}
