import { lazy } from 'react'
import type { PartyUi } from '../party'
import { CLINK, Table } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'hock',
  order: 29,
  kind: 'talk',
  players: [3, 12],
  age: [12, 'personal questions, about love as well.'],
  short: 'Get to know each other, stroke by stroke',
  sign: '#2f6b46',
  name: 'Hock di her',
  icon: CLINK,
  desc: '“Come and sit with us”: questions and tall stories for 3 to 12, for old friends and for people who have just met. The Fuizl keeps count, in pencil.',
  lede: '“Come and sit with us.” Questions, confessions, tall stories and the odd Prost for 3 to 12 people, old friends or total strangers. Whoever is caught out gets a pencil stroke on their own Fuizl.',
  facts: '3 to 12 people at one table.',
  homeClass: 'hk-home',
  Backdrop: Table,
  Room: lazy(() => import('./HockRoom')),
}
