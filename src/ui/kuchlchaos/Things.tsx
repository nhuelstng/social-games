// What is on the panels: eight kinds of controls, each with its own way to be
// touched. They answer at once on this phone; the host only hears the result
// (`onUse`): a slider when it's let go, a dial when it has come to rest.
import { type CSSProperties, type KeyboardEvent, memo, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { capText, type Ctl, ctlOf, stepText } from '../../game/kuchlchaos/controls'
import { t } from '../../lang'
import { Pic } from './pics'
import { buzz, play } from './sound'
import { useTongue } from './words'

const HOLD_MS = 1_200
/** A dial or the arrow keys: this long without another step and it counts. */
const REST_MS = 330

interface ThingProps {
  c: Ctl
  v: number
  onUse: (v: number) => void
}

/** What is written on it, in the language of the kitchen. */
type Words = ReturnType<typeof useWords>
function useWords(c: Ctl) {
  const { sung } = useTongue()
  return { name: sung(c.name), cap: sung(capText(c)), steps: c.steps.map((_, i) => sung(stepText(c, i))) }
}

const TONES = ['#8cc4e8', '#a5d6a0', '#f7bfae', '#ffd76a'] as const
/** Drawings that would vanish on a face of their own colour. */
const AVOID: Record<string, number> = {
  fridge: 0, bird: 0, fish: 0, coins: 0, wasp: 3, cabbage: 1, gherkin: 1, frog: 1, hat: 1, gnome: 2, baby: 2, handshake: 2, cake: 2, oma: 2, opa: 2,
  mustard: 3, mass: 3, tuba: 3, butter: 3, cheese: 3, bulb: 3, chain: 3, sun: 3, onion: 2, cow: 2, poodle: 2,
}
const toneOf = (c: Ctl) => {
  let h = 0
  for (const x of c.key) h = (h * 31 + x.charCodeAt(0)) >>> 0
  const i = h % TONES.length
  return TONES[AVOID[c.pic] === i ? (i + 1) % TONES.length : i]
}

/** Fires on touch, not on release: that's half the fun. Keyboard and screen readers click. */
const press = (fn: () => void) => ({
  onPointerDown: (e: PointerEvent) => void (e.button === 0 && fn()),
  onClick: (e: { detail: number }) => void (e.detail === 0 && fn()),
  onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
})

function PushButton({ c, onUse }: ThingProps) {
  const { name, cap } = useWords(c)
  const [down, setDown] = useState(0)
  useEffect(() => {
    const timer = setTimeout(() => setDown(0), 170)
    return () => clearTimeout(timer)
  }, [down])
  return (
    <button
      className={`kc-push ${down ? 'down' : ''}`}
      aria-label={`${cap}: ${name}`}
      {...press(() => (setDown((n) => n + 1), play('click'), buzz(12), onUse(0)))}
    >
      <span className="dome">
        <Pic name={c.pic} />
      </span>
      <b>{cap}</b>
    </button>
  )
}

function Switch({ c, v, onUse }: ThingProps) {
  const { name, steps } = useWords(c)
  return (
    <button
      className={`kc-switch ${v ? 'on' : ''}`}
      role="switch"
      aria-checked={v === 1}
      aria-label={`${name}: ${steps[v]}`}
      {...press(() => (play('click'), buzz(12), onUse(v ? 0 : 1)))}
    >
      <span className="side">{steps[0]}</span>
      <span className="slot">
        <span className="lever">
          <Pic name={c.pic} />
        </span>
      </span>
      <span className="side">{steps[1]}</span>
    </button>
  )
}

/** A setting that is moved about before it counts. `draft` is what the hand is doing right now. */
function useDraft(v: number, steps: number, onUse: (v: number) => void) {
  const [draft, setDraft] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef({ draft, onUse })
  latest.current = { draft, onUse }
  useEffect(() => () => clearTimeout(timer.current), [])
  const shown = draft ?? v
  const move = (to: number) => {
    clearTimeout(timer.current)
    if (to === (latest.current.draft ?? v)) return
    play('click')
    buzz(6)
    latest.current.draft = to
    setDraft(to)
  }
  const commit = () => {
    clearTimeout(timer.current)
    const { draft, onUse } = latest.current
    if (draft === null) return
    latest.current.draft = null
    onUse(draft)
    setDraft(null)
  }
  const rest = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(commit, REST_MS)
  }
  const keys = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    const to = d ? Math.max(0, Math.min(steps - 1, shown + d)) : e.key === 'Home' ? 0 : e.key === 'End' ? steps - 1 : null
    if (to === null) return
    e.preventDefault()
    move(to)
    rest()
  }
  return { shown, move, commit, rest, keys }
}

const setting = ({ name, steps }: Words, v: number) => ({
  role: 'slider', tabIndex: 0, 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': steps.length - 1, 'aria-valuenow': v, 'aria-valuetext': steps[v],
})

function Slider({ c, v, onUse }: ThingProps) {
  const words = useWords(c)
  const last = c.steps.length - 1
  const { shown, move, commit, keys } = useDraft(v, last + 1, onUse)
  const track = useRef<HTMLDivElement>(null)
  const at = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect()
    move(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))))
  }
  return (
    <div
      className="kc-slider"
      {...setting(words, shown)}
      onKeyDown={keys}
      onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), at(e))}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && at(e)}
      onPointerUp={commit}
      onPointerCancel={commit}
    >
      <div className="track" ref={track}>
        <div className="fill" style={{ width: `${(shown / last) * 100}%` }} />
        {c.steps.map((_, i) => (
          <i key={i} style={{ left: `${(i / last) * 100}%` }} />
        ))}
        <span className="knob" style={{ left: `${(shown / last) * 100}%` }}>
          <Pic name={c.pic} />
        </span>
      </div>
      <div className="scale">
        {c.steps.map((x, i) => (
          <span key={x} className={i === shown ? 'on' : ''} style={{ left: `${(i / last) * 100}%` }}>
            {x}
          </span>
        ))}
      </div>
    </div>
  )
}

function Dial({ c, v, onUse }: ThingProps) {
  const words = useWords(c)
  const n = c.steps.length
  const { shown, move, commit, rest, keys } = useDraft(v, n, onUse)
  const knob = useRef<HTMLDivElement>(null)
  const hand = useRef<{ x: number; y: number; turned: boolean } | null>(null)
  const spelt = c.steps.some((x) => x.length > 2)
  const angle = (i: number) => -130 + (260 * i) / (n - 1)
  const nearest = (e: PointerEvent) => {
    const r = knob.current!.getBoundingClientRect()
    const dx = e.clientX - r.left - r.width / 2
    const dy = e.clientY - r.top - r.height / 2
    const a = (Math.atan2(dx, -dy) * 180) / Math.PI
    let best = 0
    for (let i = 1; i < n; i++) if (Math.abs(angle(i) - a) < Math.abs(angle(best) - a)) best = i
    return { step: best, far: Math.hypot(dx, dy) / (r.width / 2) }
  }
  return (
    <div
      className={`kc-dial ${spelt ? 'words' : ''}`}
      {...setting(words, shown)}
      onKeyDown={keys}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        hand.current = { x: e.clientX, y: e.clientY, turned: false }
      }}
      onPointerMove={(e) => {
        const h = hand.current
        if (!h || (!h.turned && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 9)) return
        h.turned = true
        const { step, far } = nearest(e)
        if (far > 0.25) move(step)
      }}
      onPointerUp={(e) => {
        const h = hand.current
        hand.current = null
        if (!h) return
        if (h.turned) return commit()
        // A tap: on a setting goes there, on the knob one further.
        const word = spelt && document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof HTMLElement && x.dataset.step)
        const { step, far } = nearest(e)
        if (word) return move(Number((word as HTMLElement).dataset.step)), commit()
        if (!spelt && far > 1.02) return move(step), commit()
        move((shown + 1) % n)
        rest()
      }}
      onPointerCancel={() => ((hand.current = null), commit())}
    >
      <div className="round">
        <div className="knob" ref={knob} style={{ transform: `rotate(${angle(shown)}deg)` }}>
          <i />
        </div>
        {c.steps.map((x, i) =>
          spelt ? (
            <em key={x} className={i === shown ? 'on' : ''} style={{ '--a': `${angle(i)}deg` } as CSSProperties} />
          ) : (
            <span key={x} className={i === shown ? 'on' : ''} style={{ '--a': `${angle(i)}deg` } as CSSProperties}>
              <b>{x}</b>
            </span>
          ),
        )}
      </div>
      {spelt && (
        <div className="list">
          {words.steps.map((x, i) => (
            <span key={x} data-step={i} className={i === shown ? 'on' : ''}>
              {x}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function Hold({ c, onUse }: ThingProps) {
  const { name, cap } = useWords(c)
  const [on, setOn] = useState<'no' | 'yes' | 'done'>('no')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const use = useRef(onUse)
  use.current = onUse
  useEffect(() => () => clearTimeout(timer.current), [])
  const start = () => {
    if (on === 'yes') return
    clearTimeout(timer.current)
    setOn('yes')
    play('click')
    buzz(12)
    timer.current = setTimeout(() => (setOn('done'), buzz(30), use.current(0)), HOLD_MS)
  }
  const stop = () => {
    clearTimeout(timer.current)
    setOn('no')
  }
  return (
    <button
      className={`kc-hold ${on}`}
      aria-label={t('Hold down to {cap}: {name}', { cap: cap.toLowerCase(), name })}
      onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), start())}
      onPointerUp={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && start()}
      onKeyUp={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="44" className="rail" />
          <circle cx="50" cy="50" r="44" className="go" pathLength={100} style={{ transitionDuration: on === 'yes' ? `${HOLD_MS}ms` : '0.15s' }} />
        </svg>
        <Pic name={c.pic} />
      </span>
      <b>{cap}</b>
      <small>{t('hold down')}</small>
    </button>
  )
}

function Tap({ c, onUse }: ThingProps) {
  const { name, cap } = useWords(c)
  const [n, setN] = useState(0)
  const count = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const set = (x: number) => setN((count.current = x))
  const hit = () => {
    clearTimeout(timer.current)
    if (count.current >= c.times) count.current = 0
    set(count.current + 1)
    play('click')
    buzz(10)
    const done = count.current >= c.times
    if (done) onUse(0)
    timer.current = setTimeout(() => set(0), done ? 400 : 1_600)
  }
  return (
    <button className="kc-tap" aria-label={t('{cap}: {name}, tap {n} times', { cap, name, n: c.times })} {...press(hit)}>
      <span className="lump" key={n} data-n={n}>
        <Pic name={c.pic} />
      </span>
      <b>
        {cap} <span className="times">×{c.times}</span>
      </b>
      <span className="pips">
        {Array.from({ length: c.times }, (_, i) => (
          <i key={i} className={i < n ? 'on' : ''} />
        ))}
      </span>
    </button>
  )
}

/** Swipe (left to right) and pull (downwards). */
function Drag({ c, onUse }: ThingProps) {
  const { name, cap } = useWords(c)
  const down = c.kind === 'pull'
  const [f, setF] = useState(0)
  const [free, setFree] = useState(true)
  const from = useRef<{ at: number; room: number; done: boolean } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const pos = (e: PointerEvent) => (down ? e.clientY : e.clientX)
  const fire = () => (play('click'), buzz(20), onUse(0))
  return (
    <button
      className={`kc-drag ${down ? 'pull' : 'swipe'} ${free ? 'free' : ''}`}
      aria-label={`${cap}: ${name}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const r = e.currentTarget.querySelector('.way')!.getBoundingClientRect()
        // Eight tenths of the way will do, and short strokes on a small phone as well.
        from.current = { at: pos(e), room: Math.max(40, (down ? r.height : r.width) - 56) * 0.8, done: false }
        clearTimeout(timer.current)
        setFree(false)
        setF(0)
      }}
      onPointerMove={(e) => {
        const h = from.current
        if (!h || h.done) return
        const x = Math.max(0, Math.min(1, (pos(e) - h.at) / h.room))
        setF(x)
        if (x >= 1) (h.done = true), fire()
      }}
      onPointerUp={() => ((from.current = null), setFree(true), setF(0))}
      onPointerCancel={() => ((from.current = null), setFree(true), setF(0))}
      onClick={(e) => {
        if (e.detail !== 0) return
        setF(1)
        fire()
        timer.current = setTimeout(() => setF(0), 350)
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="way" style={{ '--f': f } as CSSProperties}>
        <span className="hint" aria-hidden>
          <i /><i /><i />
        </span>
        <span className="trail" />
        <span className="tool">
          <Pic name={c.pic} />
        </span>
      </span>
      <b>{cap}</b>
    </button>
  )
}

const KINDS: Record<Ctl['kind'], (p: ThingProps) => ReactNode> = {
  button: PushButton, switch: Switch, slider: Slider, dial: Dial, hold: Hold, tap: Tap, swipe: Drag, pull: Drag,
}

interface PlateProps {
  id: number
  name: string
  v: number
  wide: boolean
  /** Result of the last touch, for a moment. */
  verdict: { n: number; ok: boolean } | null
  onUse: (id: number, v: number) => void
}

/** One enamel plate with its name and the thing on it. */
export const Plate = memo(function Plate({ id, name, v, wide, verdict, onUse }: PlateProps) {
  const c = ctlOf(name)
  const Thing = KINDS[c.kind]
  const { tongue, sung } = useTongue()
  return (
    <section
      className={`kc-plate is-${c.kind} ${wide ? 'wide' : ''}`}
      style={{ '--tone': toneOf(c) } as CSSProperties}
      data-ctl={id}
      data-key={c.key}
    >
      <h3 lang={tongue}>{sung(c.name)}</h3>
      <Thing c={c} v={v} onUse={(x) => onUse(id, x)} />
      {verdict && (
        <span key={verdict.n} className={`kc-verdict ${verdict.ok ? 'ok' : 'no'}`} role="status">
          {t(verdict.ok ? 'Done!' : 'Nobody asked!')}
        </span>
      )}
    </section>
  )
})
