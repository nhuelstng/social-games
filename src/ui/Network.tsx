// "Check my network" on the start page: does it do for playing together, and for the
// real-time games too? Only runs when somebody asks.
import { useEffect, useRef, useState } from 'react'
import { t } from '../lang'
import { probe, type Verdict } from '../net/probe'
import { GAMES, LIVE } from './games'

type Lamp = 'yes' | 'maybe' | 'no'
interface Says {
  /** Card and party games; real-time games. */
  party: Lamp
  live: Lamp
  title: string
  text: string
}
export const SAYS: Record<Verdict, Says> = {
  good: { party: 'yes', live: 'yes', title: 'Ready to play together', text: 'Phones can find each other from here and connect directly.' },
  strict: {
    party: 'yes', live: 'maybe', title: 'Most games should work',
    text: 'Your router is strict, so a direct connection to friends on other networks may fail. If a real-time game doesn’t connect, put everybody on the same Wi-Fi or on one phone’s hotspot.',
  },
  detour: {
    party: 'yes', live: 'maybe', title: 'Most games should work',
    text: 'This network seems to block direct connections to other networks. Often that is a VPN, or a company or guest Wi-Fi. For real-time games, turn the VPN off, use mobile data, or put everybody on one phone’s hotspot.',
  },
  blocked: {
    party: 'no', live: 'no', title: 'This network is in the way',
    text: 'You are online, but the services that help phones find each other can’t be reached. Turn off any VPN or ad blocker, or switch to mobile data.',
  },
  offline: { party: 'no', live: 'no', title: 'No internet', text: 'Phones need the internet to find each other, even when they lie on the same table.' },
}
export const WORD: Record<Lamp, string> = { yes: 'should work', maybe: 'may not work', no: 'won’t work' }
const live = () => GAMES.filter((g) => LIVE.includes(g.id)).map((g) => g.name).join(', ')

/** The answer stays for this visit, until the network changes. */
let known: Verdict | null = null

export function Network() {
  const [verdict, setVerdict] = useState(known), [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const run = useRef(0)
  useEffect(() => {
    const forget = () => {
      run.current++
      setVerdict((known = null))
      setBusy(false)
    }
    addEventListener('online', forget)
    addEventListener('offline', forget)
    return () => {
      run.current++
      removeEventListener('online', forget)
      removeEventListener('offline', forget)
    }
  }, [])
  const check = async () => {
    const mine = ++run.current
    setBusy(true)
    setVerdict((known = null))
    const v = await probe()
    if (mine !== run.current) return
    setVerdict((known = v))
    setBusy(false)
  }
  const says = verdict && SAYS[verdict]
  const sum = says && t(says.live === 'yes' ? 'Network: all games should work' : says.party === 'yes' ? 'Network: most games should work' : 'Network: playing together won’t work')
  const row = (name: string, small: string, lamp: Lamp | undefined) => (
    <li>
      <i className={`lamp ${lamp ?? (busy ? 'busy' : '')}`} aria-hidden />
      <span>{name}</span>
      <b>{t(lamp ? WORD[lamp] : busy ? 'checking…' : 'not checked')}</b>
      <small>{small}</small>
    </li>
  )
  return (
    <>
      <button className="mn-net" data-verdict={verdict ?? ''} aria-haspopup="dialog" onClick={() => (setOpen(true), verdict || busy || void check())}>
        <i className={`lamp ${says ? says.live : busy ? 'busy' : ''}`} aria-hidden />
        {sum ?? t(busy ? 'Checking the network…' : 'Check my network')}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={t('Network check')} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
            <h3 role="status">{t(says?.title ?? (busy ? 'Checking the network…' : 'The network has changed'))}</h3>
            <ul className="mn-check">
              {row(t('Card and party games'), t('They can take a detour if they have to.'), says?.party)}
              {row(t('Real-time games'), t('{games}. They need a direct connection.', { games: live() }), says?.live)}
            </ul>
            <p>{t(says?.text ?? (busy ? 'This takes a few seconds.' : 'Check again to see what it can do.'))}</p>
            {says && says.party === 'yes' && <p className="mn-fine">{t('This is your side only, so let your friends check theirs too. Some guest Wi-Fis keep devices apart, and that doesn’t show here.')}</p>}
            <button className="btn primary" autoFocus onClick={() => setOpen(false)}>{t('Got it')}</button>
            <button className="btn ghost" disabled={busy} onClick={() => void check()}>{t('Check again')}</button>
          </div>
        </div>
      )}
    </>
  )
}
