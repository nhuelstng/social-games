import { useEffect, useState } from 'react'

/**
 * False for the first moments of a screen. For buttons that throw the screen
 * away for everybody ("Another game"): they turn up where "Go on" just was, and
 * a tap meant for that one must not skip the ending.
 */
export function useSettled(ms = 2000): boolean {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), ms)
    return () => clearTimeout(t)
  }, [ms])
  return settled
}
