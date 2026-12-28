import { useEffect, useMemo, useRef } from 'react'
import type { Intent, RoundView, View } from '../../game/wolpertinger/game'
import { t } from '../../lang'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Beast } from './art'
import { nameIn } from './bits'
import { Rules } from './rules'
import { type House, type Mood, Scene } from './Scene'
import { Bang, Day, End, Lobby, Morning, Night, Reveal, Shot, TELL, Verdict, Vote } from './screens'
import { play, type Sound, wake } from './sound'
import './wolpertinger.css'

function moodOf(v: View | null): Mood {
  const r = v?.round
  if (!r) return 'lobby'
  switch (r.phase) {
    case 'night':
      return 'night'
    case 'morning':
      return 'dawn'
    case 'day':
      return 'day'
    case 'shot':
    case 'bang': {
      const jaga = r.shooter ?? (r.news?.k === 'shot' ? r.news.by : null)
      return r.gone.find((g) => g.id === jaga)?.how === 'night' ? 'dawn' : 'dusk'
    }
    case 'end':
      return r.ending!.winner === 'village' ? 'day' : r.ending!.winner === 'wolpi' ? 'blood' : 'night'
    default:
      return 'dusk'
  }
}

/** Whoever the news is about, and whether it has been told yet. */
function newsOf(r: RoundView, at: number): { id: string | null; told: boolean } {
  const n = r.news
  if (!n || (r.phase !== 'morning' && r.phase !== 'verdict' && r.phase !== 'bang')) return { id: null, told: true }
  if (n.k === 'night') return { id: n.dead ?? n.tracks, told: at >= TELL.morning }
  return n.k === 'vote' ? { id: n.out, told: at >= TELL.name } : { id: n.target, told: at >= TELL.bang }
}

function housesOf(v: View, at: number): House[] {
  const r = v.round
  const online = (id: string) => v.players.some((p) => p.id === id && p.connected)
  if (!r) return v.players.map((p) => ({ id: p.id, name: p.name, state: p.connected ? 'lit' : 'dark' }))
  const news = newsOf(r, at)
  return r.ids.map((id) => {
    const waits = id === news.id && !news.told
    return {
      id,
      name: nameIn(v, id),
      state: r.alive.includes(id) || waits ? (online(id) ? 'lit' : 'dark') : 'gone',
      focus: id === news.id && news.told,
    }
  })
}

/** Every phone could ring the bell, but only those that were asked to do. */
function useSounds(r: RoundView | null, at: number) {
  const told = !!r && newsOf(r, at).told
  const key = r ? `${r.n} ${r.night} ${r.phase} ${told}` : ''
  const last = useRef(key)
  useEffect(() => {
    addEventListener('pointerdown', wake)
    return () => removeEventListener('pointerdown', wake)
  }, [])
  useEffect(() => {
    if (!r || last.current === key) return
    last.current = key
    const n = r.news
    const s: Sound | null =
      r.phase === 'night' ? 'bell'
      : r.phase === 'morning' ? (!told ? 'cock' : n?.k === 'night' && n.dead ? 'gone' : null)
      : r.phase === 'verdict' ? (told ? null : 'drum')
      : r.phase === 'bang' && told ? 'bang'
      : null
    if (s) play(s)
  }, [key, r, told])
}

const place = (r: RoundView | null) => {
  if (!r) return null
  if (r.phase === 'reveal' || r.phase === 'end') return t('game {n}', { n: r.n })
  return t(r.phase === 'night' || r.phase === 'morning' ? 'night {n}' : 'day {n}', { n: r.night })
}

function Stage(p: PartyScreen<View, Intent>) {
  const { view, now } = p
  const r = view.round
  const at = r ? (now - r.since) / 1000 : 0
  // The picture only changes when one of its parts does, not with every tick of the clock.
  const houses = JSON.stringify(housesOf(view, at))
  const list = useMemo(() => JSON.parse(houses) as House[], [houses])
  const clock = r?.phase === 'night' && r.endsAt ? Math.min(1, Math.round(((now - r.since) / (r.endsAt - r.since)) * 24) / 24) : 0
  useSounds(r, at)
  // Every phase starts at the top; the long list of the last one may have been scrolled.
  const page = r ? `${r.n} ${r.night} ${r.phase}` : ''
  useEffect(() => {
    scrollTo(0, 0)
  }, [page])
  return (
    <>
      <Scene mood={moodOf(view)} houses={list} clock={clock} beast={r?.phase === 'night' || (r?.phase === 'end' && r.ending!.winner === 'wolpi')} />
      <Screen {...p} at={at} />
    </>
  )
}

function Screen(p: PartyScreen<View, Intent> & { at: number }) {
  const r = p.view.round
  if (!r) return <Lobby {...p} />
  const q = { ...p, r }
  switch (r.phase) {
    case 'reveal':
      return <Reveal {...q} />
    case 'night':
      return <Night key={`${r.n} ${r.night}`} {...q} />
    case 'morning':
      return <Morning {...q} />
    case 'day':
      return <Day {...q} />
    case 'vote':
      return <Vote key={r.runoff ? 'runoff' : 'vote'} {...q} />
    case 'verdict':
      return <Verdict {...q} />
    case 'shot':
      return <Shot {...q} />
    case 'bang':
      return <Bang {...q} />
    case 'end':
      return <End {...q} />
  }
}

export default function WpRoom(props: GameRoomProps) {
  return (
    <PartyRoom<View, Intent>
      {...props}
      game="wolpertinger"
      className={(v) => `wp wp-${moodOf(v)} wp-p-${v?.round?.phase ?? 'lobby'} ${(v?.round?.alive.length ?? 0) > 9 ? 'wp-crowd' : ''}`}
      where={(v) => place(v.round)}
      art={<Beast className="wp-search" />}
      rules={<Rules />}
    >
      {(screen) => <Stage {...screen} />}
    </PartyRoom>
  )
}
