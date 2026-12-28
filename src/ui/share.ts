import { useState } from 'react'
import { t } from '../lang'

/** Opens the phone's own share sheet, or copies the link where there is none. */
export function useShare(data: { title: string; text: string; url: string }): [share: () => void, copied: boolean] {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    if (navigator.share && navigator.canShare?.(data) !== false) {
      try {
        return await navigator.share(data)
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(data.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      prompt(t('Copy this link:'), data.url)
    }
  }
  return [() => void share(), copied]
}
