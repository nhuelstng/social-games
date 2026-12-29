// Which of the two sides somebody drives for. The letter is for those who can't tell the colours apart.
import { TEAMS } from '../../game/kart/catalog'
import type { Team } from '../../game/kart/types'
import { t } from '../../lang'

export const TeamMark = ({ of }: { of: Team }) => (
  <i className="kt-team" style={{ background: TEAMS[of].color }} role="img" aria-label={t(TEAMS[of].name)}>
    {TEAMS[of].name[0]}
  </i>
)

/** Both sides' points next to each other. */
export const TeamScore = ({ points, mine }: { points: [number, number]; mine?: Team }) => (
  <div className="kt-score">
    {([0, 1] as const).map((x) => (
      <span key={x} className={mine === x ? 'mine' : ''} style={{ background: TEAMS[x].color }}>
        {t(TEAMS[x].name)} <b>{points[x]}</b>
      </span>
    ))}
  </div>
)
