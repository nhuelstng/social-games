// Which cards this phone has already hosted, so that the next evening brings new ones.
// May fail silently (private window): then cards can come again.
const SEEN = 'sg:hock:seen'

/** The longest ago first. */
export function seen(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
export function remember(id: string) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...seen().filter((x) => x !== id), id].slice(-600)))
  } catch {
    /* private window */
  }
}
