import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Session, Snapshot } from '../net/session'

export function useSnapshot(session: Session): Snapshot {
  return useSyncExternalStore(
    (cb) => session.subscribe(cb),
    () => session.getSnapshot(),
  )
}

/** Current time on the host's clock, re-rendering every `ms`. */
export function useHostNow(offset: number, ms = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now + offset
}

/** Keep the screen on while a round is running so phones don't drop out. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      lock?.release().catch(() => {})
    }
  }, [active])
}

/** Calls `fn` when the page comes back after being hidden for at least `ms`. */
export function useResume(fn: () => void, ms = 15_000) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt >= ms) ref.current()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [ms])
}

/** Whether the device itself has a network connection. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => {
      addEventListener('online', cb)
      addEventListener('offline', cb)
      return () => {
        removeEventListener('online', cb)
        removeEventListener('offline', cb)
      }
    },
    () => navigator.onLine,
  )
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
