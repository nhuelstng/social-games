import { REGULAR_EURO } from '../../game/boazn/game'
import { RENT } from '../../game/boazn/day'
import { REGULARS } from '../../game/boazn/people'
import { Face } from './faces'
import './boazn.css'

export function Rules() {
  return (
    <>
      <ol>
        <li><b>By day</b> you stock up, write something on the board outside, and perhaps play a trick on a neighbour. Nobody sees what you plan. The rent is {RENT} € a day.</li>
        <li><b>In the evening</b> guests stand at the door. Tap a stool to seat them, and mind who sits next to whom.</li>
        <li>Tap a guest, then what they asked for. The red in their face shows the <b>Pegel</b>: merry people drink faster and tip better, full ones quarrel or fall asleep on the bar.</li>
        <li>Water and Leberkas bring them down again. Or send somebody home at the right moment: only then do they pay.</li>
        <li>When they talk, say what <i>they</i> would like to hear. Who feels understood may tell you what tomorrow brings.</li>
        <li>The <b>Deckel</b>: write it down and they love you, and maybe they pay another day. Open Deckel count half in the end.</li>
        <li>At 11 it’s closing time. <b>Oane geht no</b>: every drink now costs half as much again, but the neighbour is listening. If she calls the police, that’s 50 € and the evening is over. Call last orders before that.</li>
        <li>In the end your money counts, and {REGULAR_EURO} € for every regular who likes your place best.</li>
      </ol>
      <h4>The regulars</h4>
      <ul className="bz-people">
        {REGULARS.map((p) => (
          <li key={p.id}>
            <Face who={p.id} />
            <span><b>{p.name}</b> {p.quirk}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
