import { lazy } from 'react'
import type { PartyUi } from '../party'
import { CLINK, Table } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'hock',
  order: 29,
  kind: 'talk',
  players: [3, 12],
  short: 'Get to know each other, sip by sip',
  sign: '#2f6b46',
  name: 'Hock di her',
  icon: CLINK,
  desc: '“Come and sit with us”: a drinking game for 3 to 12, for old friends and for people who have just met. Every sip is a pencil stroke on your Fuizl.',
  lede: '“Come and sit with us.” Questions, confessions, tall stories and the odd Prost for 3 to 12 people, old friends or total strangers. Every sip becomes a pencil stroke on your own Fuizl.',
  facts: '3 to 12 grown-ups at one table. Works just as well with Spezi or water.',
  homeClass: 'hk-home',
  Backdrop: Table,
  Room: lazy(() => import('./HockRoom')),
}
