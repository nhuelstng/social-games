import { t } from '../../lang'
import { type BkIntent, type BkView, CLOCKS, MOST, YEARS } from '../../game/bockerl/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Poster } from './art'
import { Finale } from './Finale'
import { PlanDesk } from './PlanDesk'
import { calendar } from './words'
import { YearShow } from './YearShow'
import { Rules } from './rules'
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
        const tb = v.table
        if (!tb) return null
        const year = tb.phase === 'plan' ? tb.year : tb.year - 1
        return tb.phase === 'over' ? t('the end') : t('{year}, year {n} of {all}', { year: calendar(year), n: year, all: tb.years })
      }}
      art={<div className="bk-lobby-art"><Poster /></div>}
      rules={<Rules />}
    >
      {({ view, now, send }) => {
        const tb = view.table
        if (!tb) return <Lobby view={view} now={now} send={send} />
        const same = { tb, now, offset, send, isHost: isHost(view) }
        if (tb.phase === 'over') return <Finale key={tb.round} view={view} {...same} />
        return tb.phase === 'show' ? <YearShow key={`s${tb.round}-${tb.year}`} {...same} /> : <PlanDesk key={`p${tb.round}-${tb.year}-${tb.me}`} {...same} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), n = view.players.filter((p) => p.connected).length, { settings } = view
  const set = (s: Partial<BkView['settings']>) => send({ type: 'settings', settings: s })
  const all = Math.min(MOST, Math.max(2, n + settings.bots))
  return (
    <PartyLobby view={view} min={1} send={send} start={t('Found the railways')}>
      <Choice label={t('Railways from the computer')} value={settings.bots} disabled={!host} onPick={(bots) => set({ bots })} options={[[0, t('none')], [1, '1'], [2, '2'], [3, '3']] as const} />
      <p className="bk-hint-line">{t('{n} railways on the map.', { n: all })}{all === 2 && ` ${t('Three or more get in each other’s way, which is the fun of it.')}`}</p>
      <Choice label={t('How long')} value={settings.years} disabled={!host} onPick={(years) => set({ years })} options={YEARS.map((y) => [y, t('{n} years, {min} min', { n: y, min: y * 4 })] as const)} />
      <Choice label={t('Time to plan a year')} value={settings.clock} disabled={!host} onPick={(clock) => set({ clock })} options={CLOCKS.map((c) => [c, c ? `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}` : t('no limit')] as const)} />
    </PartyLobby>
  )
}
