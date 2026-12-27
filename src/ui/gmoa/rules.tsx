import { COST } from '../../game/gmoa/rules'
import { GoodIcon } from './art'
import { CARD } from './words'
import './gmoa.css'

const Cost = ({ of }: { of: keyof typeof COST }) => (
  <span className="gm-pile">
    {Object.entries(COST[of]).map(([k, n]) => (
      <span key={k}>{n > 1 && n}<GoodIcon good={k as 'wood'} /></span>
    ))}
  </span>
)

export function Rules() {
  return (
    <div className="gm-rules">
      <p>Whoever has the turn rolls two dice. Every field with that number yields: one good for each farm at one of its corners, two for a market town. The dots under a number say how often it comes up.</p>
      <ul>
        <li><b>Road</b> <Cost of="road" />: always joined to what you have.</li>
        <li><b>Farm</b> <Cost of="farm" />: 1 point. On your road, and never right next to another farm.</li>
        <li><b>Market town</b> <Cost of="market" />: 2 points, grows out of a farm.</li>
        <li><b>Card</b> <Cost of="card" />: a surprise. One may be played per turn, but not right after you bought it.</li>
      </ul>
      <p><b>Trading.</b> When it’s your turn, ask the others for what you need. When it isn’t, make the player an offer yourself. The market always takes four of a kind for one, and less if you have a farm at one of the traders on the edge of the map.</p>
      <p><b>Brotzeit.</b> If a throw brings you nothing, at least you get a pretzel. Three of them are worth any one good.</p>
      <p><b>Kneißl.</b> On a 7 he takes half from everybody with more than seven goods. Then whoever rolled sends him to a field, which yields nothing while he hides there, and takes one good from a neighbour. The real Mathias Kneißl was a robber from near Dachau, and many liked him better than the police.</p>
      <p><b>Longest road.</b> From five pieces in a row: 2 points, until somebody has a longer one.</p>
      <p><b>The Maibaum.</b> 2 points for whoever has sent out “{CARD.lads.name}” most often, at least three times. Stealing the neighbours’ maypole is an old custom.</p>
      <p>The first with enough points in their own turn wins.</p>
    </div>
  )
}
