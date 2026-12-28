import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Beast, BEAST_BADGE } from './art'
import './home.css'

/** The beast looks over the fir trees, straight at whoever types their name. */
function Backdrop() {
  return (
    <div className="wp-home-back" aria-hidden>
      <div className="wp-home-moon" />
      <Beast className="wp-home-beast" />
      <svg className="wp-home-firs" viewBox="0 0 400 120" preserveAspectRatio="none">
        <path d="M0 120V80L10 46H4L17 10L30 46H24L38 80L46 58H41L52 26L63 58H58L70 92L82 74H77L90 40L103 74H98L112 96L150 100L190 96L240 100L282 96L292 72H287L300 36L313 72H308L320 90L330 62H325L340 22L355 62H350L360 82L370 48H364L380 6L396 48H390L400 70V120Z" fill="#0b1714" />
      </svg>
    </div>
  )
}

export const info: PartyUi = {
  id: 'wolpertinger',
  order: 10,
  kind: 'talk',
  players: [5, 15],
  age: [12, 'creepy nights, lying and voting people out.'],
  short: 'Who grows antlers at night?',
  sign: '#24405f',
  name: 'Wolpertinger',
  icon: BEAST_BADGE,
  desc: 'Who among you grows antlers at night? A game of secret roles, lies and votes in a mountain village, for 5 to 15 people in one room.',
  lede: 'For 5 to 15 people in the same room. At night the Wolpertingers drag somebody off, by day you talk, lie and vote. The phones tell the story, so nobody sits out.',
  facts: '5 to 15 players, each on their own phone.',
  homeClass: 'wp-home',
  Backdrop,
  Room: lazy(() => import('./WpRoom')),
}
