// The phone's own post bag. A view brings a drawing only once (see `parcel` in
// game.ts), so whatever comes in is kept here, and what is missing is asked for.
import { useEffect, useState } from 'react'
import { type StilleIntent, type StilleView, taskKey } from '../../game/stille-post/game'
import type { Session } from '../../net/session'

export const linkKey = (round: number, chain: number, link: number) => `${round}/${chain}/${link}`

export class Bag {
  private inks = new Map<string, string>()
  private drafts = new Map<string, string>()

  take(view: StilleView | null) {
    const r = view?.round
    if (!r) return
    if (r.work?.task?.ink) this.inks.set(taskKey(r), r.work.task.ink)
    if (r.work?.task?.draft) this.drafts.set(taskKey(r), r.work.task.draft)
    r.show?.links.forEach((l, k) => l.ink && this.inks.set(linkKey(r.n, r.show!.chain, k), l.ink))
    r.end?.letters.forEach((c, i) => c.links.forEach((l, k) => l.ink && this.inks.set(linkKey(r.n, i, k), l.ink)))
  }
  ink = (key: string) => this.inks.get(key)
  draft = (key: string) => this.drafts.get(key)
}

export function useBag(session: Session): Bag {
  const [bag] = useState(() => new Bag())
  const read = () => {
    const v = session.getSnapshot().view
    if (v?.game === 'stille-post') bag.take(v as StilleView)
  }
  read()
  // React may skip a view when two come quickly after each other; the bag must not.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => session.subscribe(read), [session])
  return bag
}

/** Asks the host again and again while something is missing. */
export function useResend(missing: boolean, send: (i: StilleIntent) => void, chain?: number) {
  useEffect(() => {
    if (!missing) return
    const ask = () => send({ type: 'resend', ...(chain !== undefined && { chain }) })
    ask()
    const t = setInterval(ask, 2500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing, chain])
}
