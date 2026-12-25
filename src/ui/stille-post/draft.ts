// What somebody is working on right now: on this phone at once, at the host now and
// then and whenever the phone might be about to go away.
import { useEffect, useRef } from 'react'

const EVERY = 12_000
/** So long before the end the last draft goes out. */
const LAST = 900

const prefix = (code: string) => `sp:${code}:`

export function loadDraft(code: string, key: string): string | null {
  try {
    return sessionStorage.getItem(prefix(code) + key)
  } catch {
    return null
  }
}

function saveDraft(code: string, key: string, value: string) {
  try {
    // only the current task's draft is ever needed again
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('sp:') && k !== prefix(code) + key) sessionStorage.removeItem(k)
    sessionStorage.setItem(prefix(code) + key, value)
  } catch {
    /* storage full or disabled: the host still gets its drafts */
  }
}

/** `post` sends a draft to the host. Returns a function to call with every change. */
export function useDraft({ code, key, active, left, post }: { code: string; key: string; active: boolean; left: number | null; post: (value: string) => void }) {
  const now = useRef({ value: null as string | null, sent: null as string | null, at: Date.now(), active, post })
  now.current.active = active
  now.current.post = post

  const flush = () => {
    const d = now.current
    if (!d.active || d.value === null || d.value === d.sent) return
    d.sent = d.value
    d.at = Date.now()
    d.post(d.value)
  }
  useEffect(() => {
    if ((left !== null && left <= LAST) || Date.now() - now.current.at > EVERY) flush()
  })
  useEffect(() => {
    // the screen gets locked, another app comes up, the page reloads
    const away = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', away)
    addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', away)
      removeEventListener('pagehide', flush)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (value: string) => {
    now.current.value = value
    saveDraft(code, key, value)
  }
}
