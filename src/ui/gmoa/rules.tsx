import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { COST, HOUSES } from '../../game/gmoa/rules'
import { GoodIcon, SignIcon } from './art'
import { HOUSE } from './words'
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
      <p>{rich('<b>The calendar.</b> Two pages hang on the wall. In your turn you tear one off, and it says what the weather is, for example {sign}. Every field with that sign bears one good for each farm at its corners, no matter whose turn it is. If a page brings you nothing, you get a Brotzeit. Three of them are worth any one good.', { sign: <SignIcon sign="sun" /> })}</p>
      <ul>
        <li>{rich('<b>Road</b> {cost}: always joined to what you have.', { cost: <Cost of="road" /> })}</li>
        <li>{rich('<b>Farm</b> {cost}: 1 point. On your road, and never right next to another farm.', { cost: <Cost of="farm" /> })}</li>
        {HOUSES.map((h) => <li key={h}><b>{t(HOUSE[h].name)}</b> <Cost of={h} />: {t(HOUSE[h].text)}</li>)}
        <li>{rich('<b>Favour</b> {cost}: somebody in the village owes you one. Call in one per turn, but not right after you got it.', { cost: <Cost of="favour" /> })}</li>
      </ul>
      <p>{t('A farm grows only once, so think about which house it is to be.')}</p>
      <p>{rich('<b>Trading.</b> When it’s your turn, ask the others for what you need. When it isn’t, make the player an offer yourself. The market takes three of a kind for one, and the traders at the passes only two of what they are after.')}</p>
      <p>{rich('<b>Kneißl.</b> On some pages he is about. Whoever tore it off sends him up to two fields further. Nobody harvests where he hides. He takes one good from the richest farm there and gives it to whoever has the fewest points. The real Mathias Kneißl was a robber from near Dachau, and many liked him better than the police.')}</p>
      <p>{rich('<b>Winter.</b> A year has twelve pages, and every weather comes twice. After the last one, only six goods keep in each barn. Then the Gmoa, the village council, votes on one of two laws for the next year. Everybody has one vote, one more for each tavern, and one more for each Brotzeit they hand round.')}</p>
      <p>{rich('<b>Honours.</b> Three of ten are up for grabs, different ones each time. Each is worth 2 points to whoever is ahead.')}</p>
      <p>{t('The first with enough points in their own turn wins.')}</p>
    </div>
  )
}
