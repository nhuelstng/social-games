import { DANGER, type GeheimratIntent, type GeheimratView, helpers, knowsHelpers, LOCAL_GOAL, type Power, powers, PRUSSIAN_GOAL, STOVE } from '../../game/geheimrat/game'
import type { SeatIntent } from '../../game/party/party'
import { isHost, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { PowerPlan, type Screen } from './bits'
import { End } from './End'
import './geheimrat.css'
import { Portrait } from './heads'
import { Round } from './Round'
import { POWER } from './words'

const KINDS: Power[] = ['drawer', 'papers', 'chain', 'ticket']

const Rules = () => (
  <>
    <p>
      You are the council of a Bavarian village. Most of you are locals. The rest are Preißn in disguise (one Preiß, two Preißn), and their boss is the <b>Geheimrat</b>.
    </p>
    <ul>
      <li>
        <b>Locals</b> win with {LOCAL_GOAL} white-blue decrees, or when the Geheimrat is sent to Berlin.
      </li>
      <li>
        <b>Preißn</b> win with {PRUSSIAN_GOAL} Prussian decrees, or when the Geheimrat is elected clerk once {DANGER} Prussian decrees hang.
      </li>
    </ul>
    <p>
      <b>A term</b>
    </p>
    <ol>
      <li>The chain of office goes round. Whoever wears it is mayor and proposes a clerk. The mayor and the clerk who were elected last can’t be proposed. With 5 or fewer left in the village, only that clerk can’t.</li>
      <li>Everybody votes, Jawoi or Naa. A tie is a no. The votes are shown afterwards.</li>
      <li>Three failed elections in a row and the Stammtisch nails up the top draft.</li>
      <li>Elected, the mayor gets three drafts and drops one. The clerk gets the other two and passes one. Nobody sees what was dropped, and both may lie about it. The drawer starts with 6 white-blue and 11 Prussian drafts.</li>
      <li>Some Prussian decrees give the mayor a power. The signs on the border post show which, and the minutes list them.</li>
      <li>Once {DANGER} Prussian decrees hang, every elected clerk who doesn’t end the game is marked “not Geheimrat”, for all to see.</li>
    </ol>
    <ul>
      {KINDS.map((k) => (
        <li key={k}>
          <b>{POWER[k].name}.</b> {POWER[k].does}
        </li>
      ))}
      <li>
        <b>The stove.</b> Once {STOVE} Prussian decrees hang, the clerk may ask the mayor to burn both drafts. That counts as a failed election.
      </li>
    </ul>
    <p>Whoever is in Berlin says nothing more. Never show your phone, only talk about it.</p>
    <p className="gh-credit">
      After the rules of Secret Hitler by Max Temkin, Mike Boxleiter, Tommy Maranges and Mackenzie Schubert (Goat, Wolf & Cabbage), CC BY-NC-SA 4.0. Village, words and pictures are our own.
    </p>
  </>
)

/** Who will sit at the table, for as many as are here. */
function Cast({ n }: { n: number }) {
  const at = Math.min(10, Math.max(5, n))
  const h = helpers(at)
  return (
    <div className="gh-cast-plan">
      <p className="label">With {at} players</p>
      <ul>
        <li>
          <Portrait role="local" />
          <b>{at - 1 - h}</b> locals
        </li>
        <li>
          <Portrait role="preiss" />
          <b>{h}</b> {h === 1 ? 'Preiß' : 'Preißn'}
        </li>
        <li>
          <Portrait role="geheimrat" />
          <b>1</b> Geheimrat
        </li>
      </ul>
      <p>{knowsHelpers(at) ? 'The Preiß and the Geheimrat know each other.' : 'The Preißn know each other and the Geheimrat. The Geheimrat doesn’t know who they are.'}</p>
      <PowerPlan powers={powers(at)} />
    </div>
  )
}

function Lobby({ view, send }: Screen) {
  const here = view.players.filter((p) => p.connected).length
  return (
    <PartyLobby view={view} min={5} send={send} start="Open the meeting">
      <Cast n={here} />
      {here > 10 && <p>Only 10 fit on the council. The others watch this time.</p>}
      {isHost(view) && <p>Sit so that nobody sees anybody else’s screen.</p>}
    </PartyLobby>
  )
}

export default function GhRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GeheimratView, GeheimratIntent | SeatIntent>
      {...props}
      game="geheimrat"
      className={(v) => `gh ${v?.round ? (v.round.phase === 'reveal' ? 'gh-plain' : 'gh-play') : 'gh-plain'}`}
      where={(v) => (v.round && v.round.phase !== 'reveal' && v.round.phase !== 'over' ? `term ${v.round.terms.length + (['nominate', 'vote'].includes(v.round.phase) ? 1 : 0)}` : null)}
      art={<Portrait role="geheimrat" className="gh-wait" />}
      rules={<Rules />}
    >
      {(screen) =>
        !screen.view.round ? <Lobby {...screen} /> : screen.view.round.phase === 'over' ? <End {...screen} r={screen.view.round} /> : <Round {...screen} r={screen.view.round} />
      }
    </PartyRoom>
  )
}
