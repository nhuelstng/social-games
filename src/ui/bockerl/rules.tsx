import { COST, FEAST, HOURS, LATE, PRIZE, OPENING, FARES, AID, VALUE } from '../../game/bockerl/rules'
import './bockerl.css'

export function Rules() {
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
