import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Stube } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'boazn',
  order: 17,
  kind: 'build',
  players: [1, 6],
  age: [12, 'alcohol, drunken guests and brawls.'],
  short: 'Your own bar, and its regulars',
  sign: '#8a4a22',
  name: 'Oane geht no',
  desc: 'You run a Boazn: six stools, twelve regulars, one neighbour with a telephone. Know your people, and know when to stop.',
  lede: 'A tiny bar, dark wood, and the same people as every night. Pour, listen, keep Kare away from Luggi, and decide how long this can still go well.',
  facts: '1 to 6 players. Rival landlords in one street, or all behind the same bar.',
  icon: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M14 30h36l-3 30H17z" fill="#e0a028"/>
    <path d="M14 30h36l-3 30H17z" fill="none" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
    <path d="M32 2v9" stroke="#222a38" stroke-width="4"/>
    <path d="M10 25C10 14 20 10 32 10s22 4 22 15z" fill="#2f6b45" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
    <path d="M24 38v14M32 38v14M40 38v14M19 50l26-9" stroke="#222a38" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
  homeClass: 'bz-home',
  Backdrop: Stube,
  Room: lazy(() => import('./BzRoom')),
}
