// What this phone keeps for itself. Everything here may fail silently: then
// questions can come again, and a reload loses a half-written lie.
const SEEN = 'sg:schmarrn:seen'
const DRAFT = 'sg:schmarrn:draft'

/** Questions hosted on this phone, the longest ago first. */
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
    localStorage.setItem(SEEN, JSON.stringify([...seen().filter((x) => x !== id), id]))
  } catch {
    /* private window */
  }
}

/** The half-written lie, for one question in one room. */
export function draft(key: string): string {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as { key?: unknown; text?: unknown } | null
    return d?.key === key && typeof d.text === 'string' ? d.text : ''
  } catch {
    return ''
  }
}

export function saveDraft(key: string, text: string) {
  try {
    sessionStorage.setItem(DRAFT, JSON.stringify({ key, text }))
  } catch {
    /* private window */
  }
}
