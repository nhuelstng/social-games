const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Glides down to `el`. Returns a function that gives up on it. */
export function glideTo(el: Element | null) {
  const go = () => el?.scrollIntoView({ block: 'end', behavior: still() ? 'auto' : 'smooth' })
  // the page is still unrolling; go along, and once more when it is all there
  const ts = [setTimeout(go, 60), setTimeout(go, 480)]
  return () => ts.forEach(clearTimeout)
}

/** Starts a new screen at the top. */
export function toTop() {
  const go = () => scrollTo({ top: 0 })
  go()
  // Chrome moves a glide that is under way on by one more frame, even after the jump.
  const t = setTimeout(go, 90)
  return () => clearTimeout(t)
}
