// A night on the screen: the picture, the stick, two buttons, and who is known to be gone.
import { useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { LOCAL_MODE } from '../../app/store'
import { NightRuntime } from '../../game/rauhnacht/night'
import { TRUCE } from '../../game/rauhnacht/sim'
import type { Deed, News, RnIntent, RnView, Round, World } from '../../game/rauhnacht/types'
import type { Session } from '../../net/session'
import { formatClock } from '../hooks'
import { useStickSide } from '../kart/Stick'
import { type Device, Hands, TRAVEL } from './input'
import { NightScene } from './scene'
import { sound, useMuted } from './sound'
import { DO, ROLE, TODO } from './words'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:rn:${code}`

interface Hud {
  world: World
  left: number
  ms: number
  deed: Deed
}

export function NoDirect() {
  return <p className="rn-direct" role="alert">{t('No direct connection to the host, and this game needs one. Turn off any VPN, or connect both devices to the same phone hotspot. Until then the computer plays for you.')}</p>
}

export function NightView({ session, view, round, status, onMenu }: { session: Session; view: RnView; round: Round; status: string; onMenu: () => void }) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null)
  const runtime = useRef<NightRuntime | null>(null)
  const [hud, setHud] = useState<Hud | null>(null)
  const [device, setDevice] = useState<Device>('keys')
  const [shout, setShout] = useState<{ id: number; text: string; bad: boolean } | null>(null)
  const side = useStickSide(), muted = useMuted(), detour = session.getSnapshot().detour
  const latest = useRef({ round, view })
  latest.current = { round, view }

  useEffect(() => {
    if (runtime.current) runtime.current.round = round
  }, [round])

  useEffect(() => {
    const { round, view } = latest.current, el = box.current!
    const rt = new NightRuntime(round, {
      rt: session.rt,
      isHost: session.isHost,
      me: view.me,
      secret: view.secret ?? null,
      minutes: view.settings.minutes,
      send: (i: RnIntent) => session.send(i),
      now: () => Date.now() + session.getSnapshot().clockOffset,
      load: () => store.getItem(saveKey(view.code)),
      save: (s) => {
        try {
          store.setItem(saveKey(view.code), s)
        } catch {
          /* the night just can't survive a reload */
        }
      },
    })
    runtime.current = rt
    const hands = new Hands(el)
    hands.onDevice = setDevice
    setDevice(hands.device)
    const canvas = document.createElement('canvas')
    canvas.className = 'rn-canvas'
    el.prepend(canvas)
    const q = new URLSearchParams(location.search).get('gfx'), scene = q === 'off' ? null : new NightScene(canvas, rt, q === 'low')
    ;(window as unknown as { __rn?: unknown }).__rn = { runtime: rt, scene }

    let shoutId = 0, size = '', hudAt = 0, prev = performance.now(), frame = 0, step = 0, wind = 1, began = false, ended = false, dead = false
    const say = (text: string, bad = false) => {
      const id = ++shoutId
      setShout({ id, text, bad })
      setTimeout(() => !dead && setShout((s) => (s?.id === id ? null : s)), 2600)
    }
    const nameOf = (slot: number) => rt.round.crew.find((c) => c.slot === slot)?.name ?? t('Somebody')
    rt.onNews = (n: News) => {
      scene?.news(n)
      const b = rt.body!, d = Math.hypot(n.x - b.x, n.y - b.y), me = rt.slot
      sound.play(n.kind, n.kind === 'found' ? 0.8 : 1 / (1 + (d / 6) ** 2), (n.x - b.x) / 9)
      if (n.kind === 'hit' && n.to === me) {
        say(n.by >= 0 ? t('{name} hit you!', { name: nameOf(n.by) }) : t('Somebody hit you!'), true)
        navigator.vibrate?.(120)
      } else if (n.kind === 'straw' && n.to === me) {
        say(t('You are straw'), true)
        navigator.vibrate?.([120, 60, 240])
      } else if (n.kind === 'found') {
        const role = rt.world?.found.find((f) => f.slot === n.to)?.role
        if (role) say(t('{name} is straw: {role}', { name: nameOf(n.to), role: t(ROLE[role]) }), role !== 'percht')
      }
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.25, (now - prev) / 1000)
      prev = now
      rt.update(dt, hands.poll())
      const w = rt.world
      if (!began && rt.ms >= 0 && rt.ms < 1500) sound.play('bell')
      began ||= rt.ms >= 0
      if (w?.over && !ended) sound.play((w.over === 2) === (w.me.role === 'percht') ? 'dawn' : 'lost')
      ended = !!w?.over
      if (rt.body && rt.ms > 0 && w?.me.alive) {
        const v = Math.hypot(rt.body.vx, rt.body.vy)
        if (v > 0.4 && (step -= dt * v) <= 0) (step = 1.3), sound.play('step', 0.3)
      }
      if ((wind -= dt) <= 0) (wind = 4 + Math.random() * 5), sound.play('wind', 1, Math.random() * 2 - 1)
      const top = bar.current?.offsetHeight ?? 60, bottom = hands.device === 'touch' ? 190 : 120, key = `${el.clientWidth}x${el.clientHeight}x${top}x${bottom}`
      if (key !== size && el.clientWidth) (size = key), scene?.resize(el.clientWidth, el.clientHeight, top, bottom)
      scene?.frame(dt)
      if (knob.current) knob.current.style.transform = hands.stick ? `translate(${hands.stick.dx}px, ${hands.stick.dy}px)` : ''
      if (now - hudAt > 90 && w) (hudAt = now), setHud({ world: w, left: rt.left, ms: rt.ms, deed: rt.deed })
    }
    frame = requestAnimationFrame(tick)
    // When the host looks at another tab, no frames are drawn, but the others play on.
    const pump = setInterval(() => performance.now() - rt.ranAt > 150 && rt.update(0.1), 60)
    return () => {
      dead = true
      cancelAnimationFrame(frame)
      clearInterval(pump)
      hands.dispose()
      rt.dispose()
      canvas.remove()
      runtime.current = null
    }
  }, [session, round.n])

  const w = hud?.world, me = w?.me, role = view.role ?? 'folk', before = !hud || hud.ms < 0, touch = device === 'touch'
  const pack = w?.pack.filter((s) => s !== me?.slot).map((s) => round.crew.find((c) => c.slot === s)?.name) ?? []
  const peace = !!hud && hud.ms < TRUCE * 1000
  return (
    <div className={`rn-night ${device} stick-${side} ${me && !me.alive ? 'ghost' : ''}`} ref={box}>
      <div className="rn-bar" ref={bar}>
        <span className={`rn-role ${role}`}>
          <b>{t(ROLE[role])}</b>
          <small>{me && !me.alive ? t('Ghost') : <span className="rn-warm" role="img" aria-label={t('Warmth: {n}', { n: me?.warm ?? 3 })}>{[1, 2, 3].map((n) => <i key={n} className={n <= (me?.warm ?? 3) ? 'on' : ''} />)}</span>}</small>
        </span>
        <span className="rn-clock">
          <b role="timer">{formatClock(hud ? hud.left : view.settings.minutes * 60_000)}</b>
          <small>{t('until dawn')}</small>
        </span>
        <button className="rn-icon" aria-label={t(muted ? 'Turn sound on' : 'Turn sound off')} aria-pressed={muted} onClick={sound.toggle}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor" />
            <path d={muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8.500c2 2 2 5 0 7'} />
          </svg>
        </button>
        <button className="rn-icon" aria-label={t('Menu')} onClick={onMenu}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        {!!w?.found.length && (
          <ul className="rn-found" aria-label={t('Turned to straw')}>
            {w.found.map((f) => <li key={f.slot} className={f.role}><s>{round.crew.find((c) => c.slot === f.slot)?.name}</s> {t(ROLE[f.role])}</li>)}
          </ul>
        )}
      </div>

      {detour ? <NoDirect /> : status !== 'connected' && <p className="rn-note" role="status">{t('Connection lost. Looking for the others…')}</p>}
      {shout && !w?.over && <p className={`rn-shout ${shout.bad ? 'bad' : ''}`} key={shout.id} role="status">{shout.text}</p>}
      {!!w?.over && <p className="rn-shout stay" role="status">{t(w.over === 1 ? 'The village is saved' : 'Only straw is left')}</p>}

      {before && w && (
        <div className={`rn-intro ${role}`}>
          <p>{t('Only for your eyes')}</p>
          <h2>{t(role === 'percht' ? 'You are a Percht' : role === 'gendarm' ? 'You are the Gendarm' : 'You are a villager')}</h2>
          {pack.length > 0 && <p className="rn-pack">{t('With you: {names}', { names: pack.join(', ') })}</p>}
          <ul>{TODO[role].map((x) => <li key={x}>{t(x)}</li>)}</ul>
          <b className="rn-count">{Math.max(1, Math.ceil(-hud.ms / 1000))}</b>
        </div>
      )}

      <div className="rn-stick" aria-hidden style={{ '--travel': `${TRAVEL}px` } as React.CSSProperties}><i ref={knob} /></div>
      {me?.alive !== false && (
        <div className="rn-buttons">
          <button data-do="use" className={`rn-use ${hud?.deed ?? 'none'}`} disabled={!w}>
            <svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="29" pathLength="1" strokeDasharray={`${me?.prog ?? 0} 1`} opacity={me?.prog ? 1 : 0} /></svg>
            <span>{hud && hud.deed !== 'none' ? t(DO[hud.deed]) : role === 'percht' && me && me.hex > 0 ? t('Touch in {n}', { n: Math.ceil(me.hex) }) : t('Nothing here')}</span>
            {hud && hud.deed !== 'none' && <small>{t('hold')}</small>}
            {!touch && <kbd>{device === 'pad' ? 'A' : 'E'}</kbd>}
          </button>
          <button data-do="ball" className="rn-ball" disabled={!w || peace || me!.cool > 0.15}>
            <span>{t(peace ? 'Truce' : 'Throw')}</span>
            {!touch && <kbd>{device === 'pad' ? 'X' : t('Space')}</kbd>}
          </button>
        </div>
      )}
      {me && !me.alive && !w?.over && <p className="rn-ghost">{t('You are a ghost. You see everybody, and you keep quiet.')}</p>}
    </div>
  )
}
