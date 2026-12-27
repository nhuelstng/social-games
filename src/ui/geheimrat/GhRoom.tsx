import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { type GeheimratIntent, type GeheimratView, helpers, knowsHelpers, powers } from '../../game/geheimrat/game'
import type { SeatIntent } from '../../game/party/party'
import { isHost, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { PowerPlan, type Screen } from './bits'
import { End } from './End'
import { Rules } from './rules'
import './geheimrat.css'
import { Portrait } from './heads'
import { Round } from './Round'


/** Who will sit at the table, for as many as are here. */
function Cast({ n }: { n: number }) {
  const at = Math.min(10, Math.max(5, n))
  const h = helpers(at)
  return (
    <div className="gh-cast-plan">
      <p className="label">{t('With {n} players', { n: at })}</p>
      <ul>
        <li>
          <Portrait role="local" />
          {rich('<b>{n}</b> locals', { n: at - 1 - h })}
        </li>
        <li>
          <Portrait role="preiss" />
          {rich(h === 1 ? '<b>{n}</b> Preiß' : '<b>{n}</b> Preißn', { n: h })}
        </li>
        <li>
          <Portrait role="geheimrat" />
          <b>1</b> {t('Geheimrat')}
        </li>
      </ul>
      <p>{t(knowsHelpers(at) ? 'The Preiß and the Geheimrat know each other.' : 'The Preißn know each other and the Geheimrat. The Geheimrat doesn’t know who they are.')}</p>
      <PowerPlan powers={powers(at)} />
    </div>
  )
}

function Lobby({ view, send }: Screen) {
  const here = view.players.filter((p) => p.connected).length
  return (
    <PartyLobby view={view} min={5} send={send} start={t('Open the meeting')}>
      <Cast n={here} />
      {here > 10 && <p>{t('Only 10 fit on the council. The others watch this time.')}</p>}
      {isHost(view) && <p>{t('Sit so that nobody sees anybody else’s screen.')}</p>}
    </PartyLobby>
  )
}

export default function GhRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GeheimratView, GeheimratIntent | SeatIntent>
      {...props}
      game="geheimrat"
      className={(v) => `gh ${v?.round ? (v.round.phase === 'reveal' ? 'gh-plain' : 'gh-play') : 'gh-plain'}`}
      where={(v) => (v.round && v.round.phase !== 'reveal' && v.round.phase !== 'over' ? t('term {n}', { n: v.round.terms.length + (['nominate', 'vote'].includes(v.round.phase) ? 1 : 0) }) : null)}
      art={<Portrait role="geheimrat" className="gh-wait" />}
      rules={<Rules />}
    >
      {(screen) =>
        !screen.view.round ? <Lobby {...screen} /> : screen.view.round.phase === 'over' ? <End {...screen} r={screen.view.round} /> : <Round {...screen} r={screen.view.round} />
      }
    </PartyRoom>
  )
}
