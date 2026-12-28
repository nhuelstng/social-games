import { lazy } from 'react'
import type { PartyUi } from '../party'
import { HELMET_BADGE, Portrait } from './heads'
import './home.css'

/** A painted town hall. Behind the geraniums somebody takes notes. */
function Backdrop() {
  return (
    <div className="gh-home-back" aria-hidden>
      <svg className="gh-home-flag">
        <defs>
          <pattern id="gh-rhombs" width="24" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-14)">
            <path d="M12 0 24 10 12 20 0 10Z" fill="#4a94cb" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="#fff" />
        <rect width="100%" height="100%" fill="url(#gh-rhombs)" />
      </svg>
      <div className="gh-home-window">
        <Portrait role="geheimrat" className="gh-home-spy" />
        <svg className="gh-home-frame" viewBox="0 0 260 250">
          <path d="M10 250V34Q130-16 250 34V250H226V52Q130 14 34 52V250Z" fill="#fff" stroke="#c9a14a" strokeWidth="3" />
          <path d="M-34 50 6 60V212L-34 216ZM294 50 254 60V212L294 216Z" fill="#2f6b45" />
          <path d="M-28 70 0 76M-28 90 0 95M-28 110 0 114M-28 130 0 133M-28 150 0 152M-28 170 0 171M-28 190 0 190M288 70 260 76M288 90 260 95M288 110 260 114M288 130 260 133M288 150 260 152M288 170 260 171M288 190 260 190" stroke="#1f4f31" strokeWidth="4" />
          <path d="M14 214H246L238 250H22Z" fill="#8a5a2c" />
          <g fill="#3f8a44">
            {[20, 48, 76, 104, 132, 160, 188, 216, 240].map((x, i) => (
              <circle key={x} cx={x} cy={210 + (i % 2) * 5} r="17" />
            ))}
          </g>
          <g fill="#d8362f">
            {[14, 34, 56, 72, 94, 112, 134, 150, 172, 192, 210, 230, 246].map((x, i) => (
              <circle key={x} cx={x} cy={202 + ((i * 7) % 16)} r="7.5" />
            ))}
          </g>
        </svg>
      </div>
    </div>
  )
}

export const info: PartyUi = {
  id: 'geheimrat',
  order: 15,
  kind: 'talk',
  players: [5, 10],
  age: [12, 'lying, suspicion and voting people out.'],
  short: 'Secret roles on the village council',
  sign: '#3f5a3a',
  name: 'Geheimrat',
  icon: HELMET_BADGE,
  desc: 'Undercover Preißn sit on the village council, and one of them is the Geheimrat. Hidden roles, votes and straight-faced lies for 5 to 10 people in one room.',
  lede: 'For 5 to 10 people in the same room. You all sit on the village council. Some of you are Preißn in rented Lederhosen, and they know each other.',
  facts: '5 to 10 players, each on their own phone. About half an hour.',
  homeClass: 'gh-home',
  Backdrop,
  Room: lazy(() => import('./GhRoom')),
}
