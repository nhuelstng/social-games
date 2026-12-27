import { type BkIntent, type BkView, CLOCKS, MOST, YEARS } from '../../game/bockerl/game'
import { COST, FEAST, HOURS, LATE, PRIZE, OPENING, FARES, AID, VALUE } from '../../game/bockerl/rules'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Poster } from './art'
import { Finale } from './Finale'
import { PlanDesk } from './PlanDesk'
import { calendar } from './words'
import { YearShow } from './YearShow'
import './bockerl.css'

type Intent = BkIntent | SeatIntent
type Screen = PartyScreen<BkView, Intent>

export default function BockerlRoom(props: GameRoomProps) {
  const offset = props.snap.clockOffset
  return (
    <PartyRoom<BkView, Intent>
      {...props}
      game="bockerl"
      className={(v) => `bk-room ${v?.table ? 'bk-at-table' : ''}`}
      where={(v) => {
        const t = v.table
        if (!t) return null
        const year = t.phase === 'plan' ? t.year : t.year - 1
        return t.phase === 'over' ? 'the end' : `${calendar(year)}, year ${year} of ${t.years}`
      }}
      art={<div className="bk-lobby-art"><Poster /></div>}
      rules={<Rules />}
    >
      {({ view, now, send }) => {
        const t = view.table
        if (!t) return <Lobby view={view} now={now} send={send} />
        const same = { t, now, offset, send, isHost: isHost(view) }
        if (t.phase === 'over') return <Finale key={t.round} view={view} {...same} />
        return t.phase === 'show' ? <YearShow key={`s${t.round}-${t.year}`} {...same} /> : <PlanDesk key={`p${t.round}-${t.year}-${t.me}`} {...same} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), n = view.players.filter((p) => p.connected).length, { settings } = view
  const set = (s: Partial<BkView['settings']>) => send({ type: 'settings', settings: s })
  const all = Math.min(MOST, Math.max(2, n + settings.bots))
  return (
    <PartyLobby view={view} min={1} send={send} start="Found the railways">
      <Choice label="Railways from the computer" value={settings.bots} disabled={!host} onPick={(bots) => set({ bots })} options={[[0, 'none'], [1, '1'], [2, '2'], [3, '3']] as const} />
      <p className="bk-hint-line">{all} railways on the map.{all === 2 && ' Three or more get in each other’s way, which is the fun of it.'}</p>
      <Choice label="How long" value={settings.years} disabled={!host} onPick={(years) => set({ years })} options={YEARS.map((y) => [y, `${y} years, ${y * 4} min`] as const)} />
      <Choice label="Time to plan a year" value={settings.clock} disabled={!host} onPick={(clock) => set({ clock })} options={CLOCKS.map((c) => [c, c ? `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}` : 'no limit'] as const)} />
    </PartyLobby>
  )
}

function Rules() {
  return (
    <div className="bk-rules">
      <p>Everybody plans in secret, then all plans happen at once. In the end your money counts, plus {VALUE.town} for each town on your line, {VALUE.city} for each city (big letters), and {PRIZE} for each express line where you are the fastest.</p>
      <ul>
        <li><b>Track.</b> Always joined to your line. Plain {COST.flat} M, hills {COST.hills}, mountains {COST.mountain}, a bridge {COST.bridge} more. Tunnels: {COST.dig.hills} through hills, {COST.dig.mountain} through mountains, also under your old track.</li>
        <li><b>Hours</b> per section: plain and tunnels {HOURS.flat}, hills {HOURS.hills}, mountains {HOURS.mountain}.</li>
        <li><b>Same section, same year?</b> You share price and track. Somebody’s already? Draw over it, pay them the price, and it is yours too.</li>
        <li><b>Orders.</b> Send a train; one end has to be on your line. Other people’s track costs 1 M toll per section and owner. If two go for one order, the faster gets it. Equal: whoever has less. Too late: {LATE} M.</li>
        <li><b>Extra money:</b> {OPENING} M for the first train into a town (flag). Passengers, each year {FARES.city} M per city and {FARES.town} per town, shared by all who stop there. {AID} M a year for the last.</li>
        <li><b>The last year:</b> the King comes. Bet in secret on your celebration: the grandest gets {FEAST[0]} M, the second {FEAST[1]}. What you spent is gone.</li>
      </ul>
    </div>
  )
}
