import { useLayoutEffect } from 'react'
import { ABILITY, type Ability, card, CARDS, doing } from '../../game/gwand/cards'
import { CLOCKS, type GwandIntent, type GwandView } from '../../game/gwand/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Gentleman } from './art'
import { ClubPick, Over, Swap, Tables } from './Between'
import { Glyph } from './bits'
import { Board } from './Board'
import './gwand.css'

type Intent = GwandIntent | SeatIntent
export type Screen = PartyScreen<GwandView, Intent>

/** Playing takes the whole screen, everything else scrolls like a page. */
const playing = (v: GwandView | null) => v?.table?.phase === 'play' || v?.table?.phase === 'round'

export default function GwandRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GwandView, Intent>
      {...props}
      game="gwand"
      className={(v) => `gw-room gw-at-${v?.table ? (playing(v) ? 'play' : v.table.phase) : 'lobby'}`}
      where={(v) => v.table && (v.table.phase === 'over' ? 'the end' : v.table.phase === 'swap' ? 'before the start' : `round ${v.table.round}`)}
      art={
        <div className="gw-loading">
          <Gentleman cloth="#2f6b45" down={false} />
        </div>
      }
      rules={<Rules />}
    >
      {(s) => <Phase {...s} />}
    </PartyRoom>
  )
}

function Phase(s: Screen) {
  const t = s.view.table
  const at = t ? `${s.view.heat}-${t.id}-${playing(s.view) ? 'play' : t.phase}` : ''
  useLayoutEffect(() => {
    // In braces: new browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0)
  }, [at])
  if (!t) return <Lobby {...s} />
  if (t.phase === 'over') return <Over key={at} {...s} t={t} />
  if (t.phase === 'swap')
    return t.seat !== null ? (
      <Swap key={at} {...s} t={t} />
    ) : (
      <div className="content gw-late">
        <h2>Cards are being sorted</h2>
        <p className="lede">You are in from the next duel. Until then, choose whose shoulder to look over.</p>
        <Tables view={s.view} send={s.send} here={-1} />
        <p className="label">Your club for then</p>
        <ClubPick view={s.view} send={s.send} />
      </div>
    )
  const away = t.seat === null
  return (
    <>
      {away && (
        <nav className="gw-watch">
          {s.view.mine !== null && <button onClick={() => s.send({ type: 'watch', table: s.view.mine! })}>← My duel</button>}
          {s.view.tables.map((x) => x.id !== t.id && x.id !== s.view.mine && (
            <button key={x.id} onClick={() => s.send({ type: 'watch', table: x.id })}>
              Table {x.id + 1}
            </button>
          ))}
        </nav>
      )}
      <Board key={at} {...s} t={t} />
    </>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view)
  const n = view.players.filter((p) => p.connected).length
  return (
    <PartyLobby view={view} min={1} send={send} start={n === 1 ? 'Play against the Wirt' : 'Shuffle the cards'}>
      <p className="label">Your club</p>
      <ClubPick view={view} send={send} />
      <Choice
        label="Time per turn"
        value={view.settings.clock}
        disabled={!host}
        onPick={(clock) => send({ type: 'settings', settings: { clock } })}
        options={CLOCKS.map((c) => [c, c ? `${c / 60} min` : 'no limit'] as const)}
      />
      <p className="gw-hint">
        {n === 1 ? 'Alone you play the Wirt. He has done this before.' : n % 2 ? 'Everybody plays at once, two at a table. One of you gets the Wirt.' : n > 2 ? 'Everybody plays at once, two at a table.' : 'A duel for two.'}
      </p>
    </PartyLobby>
  )
}

function Rules() {
  return (
    <div className="gw-rules">
      <p>Every guest at your tables has a number. The higher sum wins the round. Two rounds win the game. Each round you lose costs a trouser button, and you know what holds up your trousers.</p>
      <ol>
        <li>You get ten cards for the whole game. Only a few of them bring new ones from your deck, so don't spend them all at once.</li>
        <li>Take turns: play one card, call your leader (once per game), or pass.</li>
        <li>Whoever passes is out until the next round. The other may go on alone. Passing at the right moment is the whole art.</li>
        <li>When both have passed, you count. Then everybody goes home and the next round starts with an empty table.</li>
      </ol>
      <p>
        Guests sit at the Stammtisch, on the Tanzboden or with the Musi. Their number turns green or red when something helps or hurts them.
      </p>
      <ul>
        {(Object.keys(ABILITY) as Ability[]).map((a) => (
          <li key={a}>
            <Glyph a={a} />
            <b>{ABILITY[a].name}:</b> {ABILITY[a].text}
          </li>
        ))}
      </ul>
      <p>
        <b>Prominenz</b> has a golden edge. No weather, no Prosit and no Watschn touches them, and nobody can call them back. Only a roast works.
      </p>
      <p>Then there are cards that are not guests:</p>
      <ul>
        {Object.keys(CARDS).filter((c) => !['guest', 'weather'].includes(card(c).kind)).map((c) => (
          <li key={c}>
            <b>{card(c).name}:</b> {doing(card(c))}
          </li>
        ))}
        <li>
          <b>Bad weather:</b> everybody in one row drops to 1, on both sides, until the round is over. Only Franken lose no more than half.
        </li>
      </ul>
      <p>Tap a card to see what it does. Tap somebody's crest to see their club and who has gone home.</p>
    </div>
  )
}
