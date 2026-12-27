// What happens to the whole kitchen at once. Everything here works with a finger,
// a mouse and the keyboard; shaking the phone is an extra, never a must.
import { type ComponentType, type PointerEvent, useEffect, useRef, useState } from 'react'
import { INSPECTIONS } from '../../game/kuchlchaos/game'
import type { EventView, KcIntent, KcView, Kind } from '../../game/kuchlchaos/types'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { nameOf } from '../party/kit'
import { Inspector, Tubist } from './art'
import { Pic } from './pics'
import { stepText } from '../../game/kuchlchaos/controls'
import { buzz, play } from './sound'
import { useTongue } from './words'

export const HAPPENINGS: Record<Kind, { title: string; how: string; pic: string; good: string; bad: string }> = {
  prosit: {
    title: 'Prosit!', pic: 'mass',
    how: 'All of you lift your Maß and keep it up until the last one is there.',
    good: 'Prosit! The guests cheer', bad: '{names} never lifted the Maß',
  },
  band: {
    title: 'The brass band', pic: 'tuba',
    how: 'They march right through the kitchen. Hands off everything until they are gone.',
    good: 'The band is out. Nothing broken', bad: '{names} bumped into the tuba',
  },
  shake: {
    title: 'Out of butter', pic: 'butter',
    how: 'Everybody churns: shake your phone, or rub the screen like mad.',
    good: 'Fresh butter for everyone', bad: '{names} did not finish churning',
  },
  steam: {
    title: 'Steamed up', pic: 'cloud',
    how: 'Someone left the lid off. Wipe your screen, the orders keep running.',
    good: 'Clear view again', bad: '{names} is still in the fog',
  },
  inspector: {
    title: 'Health inspector', pic: 'paper',
    how: 'He tells only one of you what he wants to see. All of you have to set it.',
    good: 'The inspector found nothing', bad: 'The inspector wrote down {names}',
  },
  swap: {
    title: 'Staff rotation', pic: 'chefhat',
    how: 'Every panel moves on to the next phone. The slips stay.',
    good: 'New place, same chaos', bad: '',
  },
  whisper: {
    title: 'Oma is asleep', pic: 'oma',
    how: 'The orders keep running, but nobody may shout. Whisper!',
    good: 'Oma is awake. Shout!', bad: '',
  },
}

interface Props {
  view: KcView
  event: EventView
  now: number
  send: (i: KcIntent) => void
}

const names = (view: KcView, ids: string[]) => {
  const all = ids.filter((id) => id !== view.me).map((id) => nameOf(view, id))
  return all.length > 3 ? t('{names} and {n} more', { names: all.slice(0, 3).join(', '), n: all.length - 3 }) : all.join(', ')
}

function TimeLeft({ event, now }: { event: EventView; now: number }) {
  const f = Math.max(0, Math.min(1, (event.until - now) / (event.until - event.from)))
  return (
    <div className="kc-fuse" aria-hidden>
      <i style={{ transform: `scaleX(${f})` }} />
    </div>
  )
}

const LAYERS: Partial<Record<Kind, ComponentType<Props>>> = {
  prosit: Prosit, band: Band, shake: Churn, steam: Fog, inspector: Inspection, swap: Swap,
}

export function EventLayer(props: Props) {
  const { kind } = props.event
  useEffect(() => {
    play(kind === 'band' ? 'band' : kind === 'steam' ? 'sizzle' : 'event')
    buzz([80, 60, 80])
  }, [kind])
  const Layer = LAYERS[kind]
  return Layer ? <Layer {...props} /> : null
}

function Prosit({ view, event, now, send }: Props) {
  const [up, setUp] = useState(event.mine)
  const id = event.id
  const lift = (on: boolean) => {
    if (on === up) return
    setUp(on)
    if (on) (buzz(20), play('click'))
    send({ type: 'part', id, on })
  }
  // After a reload the host may still believe the Maß is up.
  useEffect(() => {
    if (event.mine) (setUp(false), send({ type: 'part', id, on: false }))
  }, []) // only once, on arrival
  const others = names(view, event.who)
  return (
    <div className="kc-event kc-prosit" role="dialog" aria-label={t('Prosit!')}>
      <h2>{t('Prosit!')}</h2>
      <p>{t('Hold your Maß up. All of you, at the same time!')}</p>
      <button
        className={`kc-lift ${up ? 'up' : ''}`}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), lift(true))}
        onPointerUp={() => lift(false)}
        onPointerCancel={() => lift(false)}
        onBlur={() => lift(false)}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && lift(true)}
        onKeyUp={() => lift(false)}
        onContextMenu={(e) => e.preventDefault()}
        autoFocus
      >
        <span className="rays" aria-hidden />
        <Pic name="mass" />
        <b>{t(up ? 'Keep it up!' : 'Press and hold')}</b>
      </button>
      <p className="who">{others ? t('Still missing: {names}', { names: others }) : up ? '' : t('Only you are missing!')}</p>
      <TimeLeft event={event} now={now} />
    </div>
  )
}

function Band({ view, event, now, send }: Props) {
  const here = now >= event.live
  const [hit, setHit] = useState(0)
  const touch = (e: PointerEvent) => {
    e.preventDefault()
    setHit((n) => n + 1)
    if (!here) return
    play('oops')
    buzz([60, 40, 60])
    send({ type: 'touch', id: event.id })
  }
  const caught = event.who.map((id) => (id === view.me ? t('you') : nameOf(view, id)))
  return (
    <div className={`kc-event kc-band ${here ? 'here' : ''}`} onPointerDown={touch}>
      <div className="sign">
        <h2>{t(here ? 'Hands off!' : 'The band is coming!')}</h2>
        <p>{t(here ? 'Don’t touch the screen until they are gone.' : 'Let go of everything, now.')}</p>
      </div>
      <div className="march" key={hit} data-hit={hit > 0 && here}>
        {['#3c8d4f', '#d8321f', '#1f4fa3', '#3c8d4f'].map((hat, i) => (
          <Tubist key={i} hat={hat} />
        ))}
      </div>
      {caught.length > 0 && <p className="caught">{t('Bumped into the tuba: {names}', { names: caught.join(', ') })}</p>}
      <TimeLeft event={{ ...event, from: event.live }} now={now} />
    </div>
  )
}

/** Finger or mouse travel, or shaking, that makes the butter. */
const CHURN_PX = 5_200
function Churn({ view, event, now, send }: Props) {
  const [f, setF] = useState(event.mine ? 1 : 0)
  const sum = useRef(0)
  const at = useRef<{ x: number; y: number } | null>(null)
  const done = useRef(event.mine)
  const add = (x: number) => {
    if (done.current) return
    sum.current = Math.min(1, sum.current + x)
    setF(sum.current)
    if (sum.current < 1) return
    done.current = true
    buzz(60)
    play('done')
    send({ type: 'part', id: event.id, on: true })
  }
  const latest = useRef(add)
  latest.current = add
  useEffect(() => {
    let last = 0
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration ?? e.accelerationIncludingGravity
      if (!a) return
      const g = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0)
      // Only real shaking counts, not walking about with the phone.
      if (Math.abs(g - last) > 5) latest.current(Math.min(0.03, Math.abs(g - last) / 1_100))
      last = g
    }
    addEventListener('devicemotion', onMotion)
    return () => removeEventListener('devicemotion', onMotion)
  }, [])
  const rub = (e: PointerEvent) => {
    const p = at.current
    at.current = { x: e.clientX, y: e.clientY }
    if (p) add(Math.min(160, Math.hypot(e.clientX - p.x, e.clientY - p.y)) / CHURN_PX)
  }
  const others = names(view, event.who)
  return (
    <div
      className="kc-event kc-churn"
      tabIndex={0}
      ref={(el) => void (el && document.activeElement !== el && !done.current && el.focus({ preventScroll: true }))}
      onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), (at.current = { x: e.clientX, y: e.clientY }))}
      onPointerMove={rub}
      onPointerUp={() => (at.current = null)}
      onKeyDown={(e) => {
        if (e.key === ' ') (e.preventDefault(), add(0.05))
      }}
    >
      <h2>{t(f >= 1 ? 'Butter!' : 'Out of butter!')}</h2>
      <p>{t(f >= 1 ? 'Yours is ready.' : 'Shake your phone, or rub the screen like mad!')}</p>
      <svg className="churn" viewBox="0 0 160 200" role="img" aria-label={t('{n} percent churned', { n: Math.round(f * 100) })}>
        <g style={{ transform: `translateY(${f >= 1 ? 26 : Math.sin(f * 90) * 24}px)` }}>
          <path d="M75 4 H85 V120 H75Z" fill="#8a5729" />
          <path d="M58 4 H102 V14 H58Z" fill="#8a5729" />
        </g>
        <path d="M34 66 H126 L140 192 H20Z" fill="#c8703a" />
        <clipPath id="kc-churn">
          <path d="M44 78 H116 L128 184 H32Z" />
        </clipPath>
        <g clipPath="url(#kc-churn)">
          <path d="M20 70 H140 V192 H20Z" fill="#fffaf0" />
          <rect x="20" y={186 - 108 * f} width="120" height="120" fill="#ffc53a" />
        </g>
        <path d="M31 92 H129 L130.5 104 H29.5Z M23 160 H137 L138.5 172 H21.5Z" fill="#2a1710" />
        <path d="M28 58 H132 V70 H28Z" fill="#8a5729" />
      </svg>
      <p className="who">{f >= 1 ? (others ? t('Still churning: {names}', { names: others }) : '') : `${Math.round(f * 100)}%`}</p>
      <TimeLeft event={event} now={now} />
    </div>
  )
}

const COLS = 8
const ROWS = 12
const CLEAR = 0.72
function Fog({ view, event, now, send }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wiped = useRef(new Set<number>())
  const at = useRef<{ x: number; y: number } | null>(null)
  const [f, setF] = useState(0)
  const clear = event.mine || f >= CLEAR

  useEffect(() => {
    const el = canvas.current
    if (!el || event.mine) return
    const w = (el.width = el.clientWidth)
    const h = (el.height = el.clientHeight)
    const g = el.getContext('2d')!
    g.fillStyle = 'rgba(236, 244, 245, 0.97)'
    g.fillRect(0, 0, w, h)
    // Blotches, so it looks like a window over a pot and not like an error.
    for (let i = 0; i < 46; i++) {
      const r = 26 + ((i * 37) % 60)
      g.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.5)' : 'rgba(196, 216, 220, 0.35)'
      g.beginPath()
      g.arc(((i * 0.618) % 1) * w, ((i * 0.377) % 1) * h, r, 0, Math.PI * 2)
      g.fill()
    }
  }, [event.mine])

  const wipe = (x0: number, y0: number, x: number, y: number) => {
    const el = canvas.current
    if (!el || clear) return
    const g = el.getContext('2d')!
    const size = Math.max(74, el.width / 5.5)
    g.globalCompositeOperation = 'destination-out'
    g.lineCap = 'round'
    g.lineWidth = size
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x + 0.1, y)
    g.stroke()
    const cw = el.width / COLS
    const ch = el.height / ROWS
    const steps = Math.ceil(Math.hypot(x - x0, y - y0) / 20) || 1
    for (let s = 0; s <= steps; s++) {
      const px = x0 + ((x - x0) * s) / steps
      const py = y0 + ((y - y0) * s) / steps
      for (let c = 0; c < COLS; c++)
        for (let r = 0; r < ROWS; r++) if (Math.hypot((c + 0.5) * cw - px, (r + 0.5) * ch - py) < size * 0.62) wiped.current.add(r * COLS + c)
    }
    const next = wiped.current.size / (COLS * ROWS)
    setF(next)
    if (next < CLEAR) return
    buzz(40)
    play('done')
    send({ type: 'part', id: event.id, on: true })
  }
  const local = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const row = useRef(0)
  if (clear) {
    const others = names(view, event.who)
    return others ? (
      <div className="kc-echo wait" role="status">
        {t('Still wiping: {names}', { names: others })}
      </div>
    ) : null
  }
  return (
    <div
      className="kc-event kc-fog"
      tabIndex={0}
      ref={(el) => void (el && document.activeElement !== el && el.focus({ preventScroll: true }))}
      onKeyDown={(e) => {
        const el = canvas.current
        if (e.key !== ' ' || !el) return
        e.preventDefault()
        const y = ((row.current++ + 0.5) / 9) * el.height
        wipe(0, y, el.width, y)
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const p = (at.current = local(e))
        wipe(p.x, p.y, p.x, p.y)
      }}
      onPointerMove={(e) => {
        const p = at.current
        if (!p) return
        const q = (at.current = local(e))
        wipe(p.x, p.y, q.x, q.y)
      }}
      onPointerUp={() => (at.current = null)}
      onPointerCancel={() => (at.current = null)}
    >
      <canvas ref={canvas} />
      {f < 0.3 && (
        <div className="scrawl">
          <h2>{t('Wipe!')}</h2>
          <p>{t('Your screen is steamed up. Rub it clear.')}</p>
        </div>
      )}
      <TimeLeft event={event} now={now} />
    </div>
  )
}

function Inspection({ view, event, now, send }: Props) {
  // He speaks the language of the kitchen: what he wants has to be told to the others.
  const { tongue, sung } = useTongue()
  const check = INSPECTIONS[event.theme], name = sung(check.name), steps = check.steps.map((_, i) => sung(stepText(check, i)))
  const thing = tongue === 'en' ? name.toLowerCase() : name
  const told = event.want !== null
  const [mine, setMine] = useState(event.mySet)
  const right = told && mine === event.want
  return (
    <div className="kc-event kc-check" role="dialog" aria-label={t('Health inspector')}>
      <div className="top">
        <Inspector />
        <div>
          <h2>{t('Health inspector!')}</h2>
          {told ? (
            <p>
              {rich('He told only you. Tell them all: {wish}', { wish: <b className="wish">{name}: {steps[event.want!]}</b> })}
            </p>
          ) : (
            <p>{t('He told one of you what he wants to see. Listen, and set your {thing}.', { thing })}</p>
          )}
        </div>
      </div>
      <h3>{t('Your {thing}', { thing })}</h3>
      <div className="options" role="radiogroup" aria-label={t('Your {thing}', { thing: name })}>
        {steps.map((x, i) => (
          <button
            key={x}
            role="radio"
            aria-checked={i === mine}
            className={i === mine ? 'on' : ''}
            onClick={() => (play('click'), buzz(10), setMine(i), send({ type: 'set', id: event.id, v: i }))}
          >
            {x}
          </button>
        ))}
      </div>
      {told ? (
        <ul className="crew">
          {event.set!.map(([id, v]) => (
            <li key={id} className={v === event.want ? 'ok' : ''}>
              <span>{id === view.me ? t('You') : nameOf(view, id)}</span> {v === event.want ? t('✓ right') : steps[v]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="who">{t('Ask who knows it!')}</p>
      )}
      {told && right && event.who.length > 0 && <p className="who">{t('Louder! {names} got it wrong.', { names: names(view, event.who) })}</p>}
      <TimeLeft event={event} now={now} />
    </div>
  )
}

function Swap() {
  return (
    <div className="kc-event kc-swap" role="alert">
      <div className="sign">
        <Pic name="chefhat" />
        <div>
          <h2>{t('Staff rotation!')}</h2>
          <p>{t('Everybody has the next one’s panel now. Have a look.')}</p>
        </div>
      </div>
    </div>
  )
}
