import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { COST, FEAST, HOURS, LATE, PRIZE, OPENING, FARES, AID, VALUE } from '../../game/bockerl/rules'
import './bockerl.css'

export function Rules() {
  return (
    <div className="bk-rules">
      <p>{t('Everybody plans in secret, then all plans happen at once. In the end your money counts, plus {town} for each town on your line, {city} for each city (big letters), and {prize} for each express line where you are the fastest.', { town: VALUE.town, city: VALUE.city, prize: PRIZE })}</p>
      <ul>
        <li>{rich('<b>Track.</b> Always joined to your line. Plain {flat} M, hills {hills}, mountains {mountain}, a bridge {bridge} more. Tunnels: {digHills} through hills, {digMountain} through mountains, also under your old track.', { flat: COST.flat, hills: COST.hills, mountain: COST.mountain, bridge: COST.bridge, digHills: COST.dig.hills, digMountain: COST.dig.mountain })}</li>
        <li>{rich('<b>Hours</b> per section: plain and tunnels {flat}, hills {hills}, mountains {mountain}.', { flat: HOURS.flat, hills: HOURS.hills, mountain: HOURS.mountain })}</li>
        <li>{rich('<b>Same section, same year?</b> You share price and track. Somebody’s already? Draw over it, pay them the price, and it is yours too.')}</li>
        <li>{rich('<b>Orders.</b> Send a train; one end has to be on your line. Other people’s track costs 1 M toll per section and owner. If two go for one order, the faster gets it. Equal: whoever has less. Too late: {n} M.', { n: LATE })}</li>
        <li>{rich('<b>Extra money:</b> {opening} M for the first train into a town (flag). Passengers, each year {city} M per city and {town} per town, shared by all who stop there. {aid} M a year for the last.', { opening: OPENING, city: FARES.city, town: FARES.town, aid: AID })}</li>
        <li>{rich('<b>The last year:</b> the King comes. Bet in secret on your celebration: the grandest gets {first} M, the second {second}. What you spent is gone.', { first: FEAST[0], second: FEAST[1] })}</li>
      </ul>
    </div>
  )
}
