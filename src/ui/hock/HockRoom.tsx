import { useEffect, useLayoutEffect, useState } from 'react'
import { CARDS } from '../../game/hock/cards'
import { CAUGHT_MS, cardOf, GLASSES, type HockIntent, type HockView, LENGTHS, type MatchView, type RoundView } from '../../game/hock/game'
import type { PlayerId, SeatIntent } from '../../game/party/party'
import { Choice, isHost, nameOf, PartyLobby, seatOf } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Glass, Mat, Table } from './art'
import { Ask } from './Ask'
import { End } from './End'
import { remember, seen } from './memory'
import { Show } from './Show'
import { GLASS, KIND } from './words'
import './hock.css'

type Intent = HockIntent | SeatIntent
export type Screen = PartyScreen<HockView, Intent>
export type RoundScreen = Screen & { m: MatchView; r: RoundView }

/** The question on the card, with the name filled in. */
export const textOf = (v: HockView, r: RoundView) => (cardOf(r.kind, r.card)?.[0] ?? '').replaceAll('{X}', nameOf(v, r.who[0]))

export default function HockRoom(props: GameRoomProps) {
  // The host's phone remembers which cards it has already served, over all rooms.
  const view = props.snap.view as HockView | null
  const r = props.session.isHost && view?.game === 'hock' ? view.match?.round : null
  const served = r && cardOf(r.kind, r.card) && (r.kind !== 'regel' || r.phase === 'show') ? r.kind + r.card : null
  useEffect(() => {
    if (served) remember(served)
  }, [served])

  return (
    <PartyRoom<HockView, Intent>
      {...props}
      game="hock"
      className={(v) => `hk-room ${v?.match ? 'hk-on' : 'hk-lobby'}`}
      backdrop={(v) => (v?.match ? null : <Table />)}
      where={(v) => v.match && (v.match.over ? 'last orders' : null)}
      art={<Mat seat={0} strokes={8}><Glass kind="helles" size={70} seat="look" /></Mat>}
      rules={<Rules />}
    >
      {(screen) => <Phase {...screen} />}
    </PartyRoom>
  )
}

function Phase(s: Screen) {
  const m = s.view.match, r = m?.round
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [r?.n, r?.phase, m?.over, !m])
  if (!m || !r) return <Lobby {...s} />
  if (m.over) return <End {...s} m={m} />
  const p = { ...s, m, r }
  return (
    <>
      <Mats {...p} />
      <div className="content hk-play" key={`${r.n}${r.phase}`}>
        {r.phase === 'ask' ? <Ask {...p} /> : <Show {...p} />}
      </div>
      <Caught {...p} />
    </>
  )
}

/** Everybody's mat with their glass and their strokes. While a question is open, a glass stands on it once they have answered. */
function Mats({ view, m, r }: RoundScreen) {
  const show = r.phase === 'show'
  return (
    <ul className={`hk-mats ${view.players.length > 6 ? 'many' : ''}`} aria-label="Everybody’s Fuizl">
      {view.players.map((p, i) => {
        const n = m.stats.sips[p.id] ?? 0, now = show ? (r.sips[p.id] ?? 0) : 0
        const thinks = !show && r.ids.includes(p.id) && !r.done.includes(p.id)
        const state = !p.connected ? 'away' : thinks ? 'thinks' : now ? 'drinks' : ''
        return (
          <li key={p.id} className={`${state} ${p.id === view.me ? 'me' : ''}`} aria-label={`${p.name}: ${n} strokes${now ? `, ${now} new` : ''}${p.connected ? '' : ', offline'}`}>
            <Mat seat={i} strokes={n} fresh={now}>
              <Glass kind={view.glasses[p.id] ?? 'helles'} level={1 - (n % 9) / 9} seat={i} size={34} />
            </Mat>
            <span className="hk-mat-name" aria-hidden>{p.name}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The house rule that holds, who was caught breaking it, and the button for that. */
function Caught({ view, m, now, send }: RoundScreen) {
  const [open, setOpen] = useState(false)
  if (!m.rule) return null
  const c = m.caught, fresh = c && now - c.at < CAUGHT_MS
  const others = view.players.filter((p) => p.id !== view.me)
  const pick = (who: PlayerId) => {
    send({ type: 'caught', who })
    setOpen(false)
  }
  return (
    <div className="hk-rule">
      {fresh ? (
        <p role="status"><b>{c.who === view.me ? 'You were' : `${nameOf(view, c.who)} was`} caught</b> by {c.by === view.me ? 'you' : nameOf(view, c.by)}. One sip.</p>
      ) : (
        <p><b>House rule:</b> {CARDS.regel[m.rule.card][0]}</p>
      )}
      <button className="btn small" onClick={() => setOpen(true)} disabled={!!fresh}>Caught!</button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Who was it?" onClick={(e) => e.stopPropagation()}>
            <h3>Who broke the rule?</h3>
            <p>{CARDS.regel[m.rule.card][0]}</p>
            <People view={view} ids={others.map((p) => p.id)} onPick={pick} />
            <button className="btn ghost" onClick={() => setOpen(false)}>Nobody, sorry</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Names to tap. */
export function People({ view, ids, picked, onPick }: { view: HockView; ids: readonly PlayerId[]; picked?: unknown; onPick: (id: PlayerId) => void }) {
  return (
    <div className="hk-people">
      {ids.map((id) => (
        <button key={id} className={picked === id ? 'on' : ''} aria-pressed={picked === id} onClick={() => onPick(id)}>
          <Dot seat={seatOf(view, id)} />
          <span>{id === view.me ? 'Me' : nameOf(view, id)}</span>
        </button>
      ))}
    </div>
  )
}
export const Dot = ({ seat }: { seat: number }) => (
  <i className="hk-dot" aria-hidden><Mat seat={seat} strokes={0} /></i>
)

function Lobby({ view, send }: Screen) {
  const host = isHost(view)
  const { crowd, cheeky, cards } = view.settings
  const set = (settings: Partial<HockView['settings']>) => send({ type: 'settings', settings })
  const mine = view.glasses[view.me] ?? 'helles'
  return (
    <PartyLobby view={view} min={3} send={(i) => send(i.type === 'start' ? { type: 'start', seen: seen() } : i)} start="Prost, let’s go">
      <p className="label">What’s in your glass?</p>
      <div className="hk-glasses" role="radiogroup" aria-label="What’s in your glass?">
        {GLASSES.map((g) => (
          <button key={g} role="radio" aria-checked={g === mine} className={g === mine ? 'on' : ''} onClick={() => send({ type: 'glass', glass: g })}>
            <Glass kind={g} size={46} seat="lobby" />
            {GLASS[g]}
          </button>
        ))}
      </div>
      <Choice label="Who is at the table?" value={crowd} disabled={!host} onPick={(v) => set({ crowd: v })} options={[['friends', 'We know each other'], ['new', 'We’re just meeting']]} />
      <Choice label="The questions" value={cheeky} disabled={!host} onPick={(v) => set({ cheeky: v })} options={[[false, 'Gmiatlich (harmless)'], [true, 'Zünftig (cheekier)']]} />
      <Choice label="How many cards" value={cards} disabled={!host} onPick={(v) => set({ cards: v })} options={LENGTHS.map((n) => [n, `${n}`] as const)} />
      <p className="hk-small">A stroke is one small sip, of whatever you like. Passing is always fine and costs nothing.</p>
    </PartyLobby>
  )
}

function Rules() {
  return (
    <>
      <p>A card comes up, everybody answers on their own phone, and then you see who drinks. A sip is a stroke on your Fuizl. Nobody wins, and nobody gets a prize for many strokes.</p>
      <ul className="hk-rules">
        {Object.entries(KIND).map(([k, { name, how, color }]) => (
          <li key={k}><b style={{ color }}>{name}</b> {how}</li>
        ))}
      </ul>
      <p>Don’t like a question? Pass. It costs nothing, and nobody may ask why. If a card is about you, you can swap it for another.</p>
      <p>Sips are small, and Spezi and water count the same. For grown-ups, and nobody drives home.</p>
    </>
  )
}
