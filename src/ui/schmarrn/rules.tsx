import { FELL_FOR_ZENZI, FOOLED, FOOLED_WITH_HELP, TRUTH } from '../../game/schmarrn/game'
import { Plums } from './bits'
import './schmarrn.css'

export function Rules() {
  return (
    <>
      <p>A question comes up. The true answer sounds made up, so you make one up that sounds true.</p>
      <ol>
        <li>Everybody writes a lie. Short, like a real answer.</li>
        <li>All lies and the truth go into one pan. Take the piece you believe.</li>
        <li>Zenzi, the cook, shows who took what, who cooked it, and which one was true.</li>
      </ol>
      <ul className="sm-price">
        <li>
          <Plums n={TRUTH} /> for finding the truth
        </li>
        <li>
          <Plums n={FOOLED} /> for everybody who swallows your lie
        </li>
        <li>
          <Plums n={FOOLED_WITH_HELP} /> instead, if Zenzi whispered it to you
        </li>
        <li>
          <Plums n={FELL_FOR_ZENZI} /> if you swallow a lie of Zenzi's own
        </li>
      </ul>
      <p>The last question counts double. You cannot take your own piece. If two of you write the same lie, both get the plums.</p>
    </>
  )
}
