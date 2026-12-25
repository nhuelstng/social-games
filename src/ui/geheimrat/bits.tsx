import { type KeyboardEvent, type PointerEvent, type ReactNode, useState } from 'react'
import { type Side, sideOf, textOf } from '../../game/geheimrat/decrees'
import type { GeheimratIntent, GeheimratView, Power, RoundView } from '../../game/geheimrat/game'
import type { SeatIntent } from '../../game/party/party'
import { Token } from '../art'
import { seatOf } from '../party/kit'
import type { PartyScreen } from '../party/PartyRoom'
import { ChainIcon, LocalMark, PowerIcon, PrussianMark, QuillIcon } from './art'
import { Portrait } from './heads'
import { list, nameIn, POWER, ROLE } from './words'

export type Screen = PartyScreen<GeheimratView, GeheimratIntent | SeatIntent>
export interface RoundProps extends Screen {
  r: RoundView
}

/** Shows only while held down: phones lie on tables, and neighbours have eyes. */
function useHold(onOpen?: () => void) {
  const [open, setOpen] = useState(false)
  const show = () => (setOpen(true), onOpen?.())
  const hide = () => setOpen(false)
  return {
    open,
    hold: {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        show()
      },
      onPointerUp: hide,
      onPointerCancel: hide,
      onLostPointerCapture: hide,
      onKeyDown: (e: KeyboardEvent) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && show(),
      onKeyUp: hide,
      onBlur: hide,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
  }
}

function Secret({ view, r }: { view: GeheimratView; r: RoundView }) {
  const role = r.role!
  const friends = r.ids.filter((id) => id !== view.me && Object.hasOwn(r.known, id))
  const boss = friends.find((id) => r.known[id] === 'geheimrat')
  const others = friends.filter((id) => id !== boss).map((id) => nameIn(view, id))
  const papers = Object.entries(r.papers)
  return (
    <>
      <b className="gh-role">{role === 'local' ? 'You are a local' : role === 'preiss' ? 'You are a Preiß' : 'You are the Geheimrat'}</b>
      <span>{ROLE[role].you}</span>
      <span>{ROLE[role].goal}</span>
      {boss && <b>The Geheimrat is {nameIn(view, boss)}.</b>}
      {!!others.length && <b>Also undercover: {list(others)}.</b>}
      {role === 'preiss' && !boss && <b>The Geheimrat has left.</b>}
      {role === 'geheimrat' && !friends.length && <b>Your people know you. You don’t know them.</b>}
      {papers.map(([id, side]) => (
        <b key={id}>
          {nameIn(view, id)}’s papers: {side === 'local' ? 'born here' : 'issued in Berlin'}.
        </b>
      ))}
    </>
  )
}

/** The first screen of a game: a passport that opens while you hold it. */
export function Passport({ view, r, onSeen }: { view: GeheimratView; r: RoundView; onSeen: () => void }) {
  const { open, hold } = useHold(onSeen)
  return (
    <button className={`gh-pass ${open ? 'open' : ''}`} {...hold} aria-label="Hold to see who you are">
      {open ? (
        <>
          <Portrait role={r.role!} />
          <span className="gh-pass-text" aria-live="polite">
            <Secret view={view} r={r} />
          </span>
        </>
      ) : (
        <span className="gh-pass-cover">
          <svg viewBox="-20 -22 40 40" aria-hidden>
            <circle r="17" fill="none" stroke="#f2b632" strokeWidth="1.500" />
            <LocalMark />
          </svg>
          <b>Papers</b>
          <span>Hold to open. Don’t let anybody look over your shoulder.</span>
        </span>
      )}
    </button>
  )
}

/** The same, small, on every other screen. */
export function Peek({ view, r }: { view: GeheimratView; r: RoundView }) {
  const { open, hold } = useHold()
  if (!r.role) return null
  return (
    <>
      <button className="gh-peek" {...hold}>
        Hold: my papers
      </button>
      {open && (
        <div className="gh-secret" aria-live="polite">
          <Portrait role={r.role} />
          <div>
            <Secret view={view} r={r} />
          </div>
        </div>
      )}
    </>
  )
}

/** Everybody on the council, and what they are up to. With `pick`, a choice. */
export function Council({ view, r, pick, chosen, note }: {
  view: GeheimratView
  r: RoundView
  pick?: (id: string) => void
  chosen?: string | null
  note?: (id: string) => ReactNode
}) {
  return (
    <ul className={`gh-council ${r.ids.length > 8 ? 'many' : ''}`} role={pick ? 'radiogroup' : undefined} aria-label="The council">
      {r.ids.map((id) => {
        const gone = r.out.includes(id)
        const on = view.players.find((p) => p.id === id)
        const can = !!pick && r.choice.includes(id)
        const inside = (
          <>
            <Token index={seatOf(view, id)} />
            <span className="gh-name">
              {nameIn(view, id)}
              {id === view.me && <i> (you)</i>}
            </span>
            {id === r.mayor && <ChainIcon />}
            {id === r.clerk && <QuillIcon />}
            <span className="gh-note">{gone ? 'in Berlin' : (note?.(id) ?? (on && !on.connected ? 'offline' : ''))}</span>
          </>
        )
        const cls = `gh-seat ${gone ? 'gone' : ''} ${id === r.mayor ? 'mayor' : ''} ${id === r.clerk ? 'clerk' : ''} ${chosen === id ? 'on' : ''} ${pick && !can ? 'barred' : ''}`
        return (
          <li key={id}>
            {pick ? (
              <button className={cls} role="radio" aria-checked={chosen === id} disabled={!can} onClick={() => pick(id)}>
                {inside}
              </button>
            ) : (
              <span className={cls}>{inside}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function Draft({ d, big }: { d: number; big?: boolean }) {
  const side: Side = sideOf(d)
  return (
    <span className={`gh-draft ${side} ${big ? 'big' : ''}`}>
      <svg viewBox="-14 -16 28 28" aria-hidden>
        {side === 'local' ? <LocalMark /> : <PrussianMark c="#1c2733" />}
      </svg>
      <b>{side === 'local' ? 'White-blue' : 'Prussian'}</b>
      <span>{textOf(d)}</span>
    </span>
  )
}

const NTH = ['1st', '2nd', '3rd', '4th', '5th', '6th']
/** Which Prussian decree brings the mayor what. */
export const PowerPlan = ({ powers }: { powers: (Power | null)[] }) => (
  <div className="gh-plan-powers">
    <p>What Prussian decrees bring their mayor:</p>
    <ul>
      {powers.map((p, i) => p && (
        <li key={i}>
          <PowerIcon p={p} size={20} /> {NTH[i]} decree: {POWER[p].name}
        </li>
      ))}
    </ul>
  </div>
)

/** The host's way to get on when somebody sleeps. Asks twice. */
export function Sure({ children, onSure, className = 'btn ghost small' }: { children: ReactNode; onSure: () => void; className?: string }) {
  const [sure, setSure] = useState(false)
  return (
    <button className={className} onClick={() => (sure ? (setSure(false), onSure()) : setSure(true))} onBlur={() => setSure(false)}>
      {sure ? 'Sure? Tap again' : children}
    </button>
  )
}
