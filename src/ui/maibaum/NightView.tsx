// A night on the screen: the picture, the stick, the button, and what to do now.
import { useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { LOCAL_MODE } from '../../app/store'
import { away, HOLD, type Verb } from '../../game/maibaum/act'
import { TEAMS } from '../../game/maibaum/game'
import { toPole } from '../../game/maibaum/move'
import { NightRuntime } from '../../game/maibaum/night'
import { type Match, type MbIntent, type MbView, type Noise, THIEF, type World } from '../../game/maibaum/types'
import type { Session } from '../../net/session'
import { formatClock } from '../hooks'
import { useStickSide } from '../kart/Stick'
import { Crate } from './art'
import { type Device, Hands, TRAVEL } from './input'
import { NoDirect } from './NoDirect'
import { NightScene } from './scene'
import { sound, useMuted } from './sound'
import { hintFor, SAY } from './words'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:mb:${code}`

export interface MbHandle {
  runtime: NightRuntime
  scene: NightScene | null
}
interface Hud {
  world: World
  left: number
  ms: number
  verb: Verb | null
  hint: string | null
}

export function NightView({ session, view, match, status, onMenu }: { session: Session; view: MbView; match: Match; status: string; onMenu: () => void }) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null)
  const runtime = useRef<NightRuntime | null>(null)
  const [hud, setHud] = useState<Hud | null>(null)
  const [device, setDevice] = useState<Device>('keys')
  const [shout, setShout] = useState<{ id: number; text: string; bad: boolean } | null>(null)
  const side = useStickSide(), muted = useMuted(), detour = session.getSnapshot().detour
  const latest = useRef({ match, view })
  latest.current = { match, view }

  useEffect(() => {
    if (runtime.current) runtime.current.match = match
  }, [match])

  useEffect(() => {
    const { match, view } = latest.current, el = box.current!
    const rt = new NightRuntime(match, {
      rt: session.rt,
      isHost: session.isHost,
      me: view.me,
      key: view.key,
      secret: view.secret ?? null,
      send: (i: MbIntent) => session.send(i),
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
    canvas.className = 'mb-canvas'
    el.prepend(canvas)
    const q = new URLSearchParams(location.search).get('gfx'), scene = q === 'off' ? null : new NightScene(canvas, rt, q === 'low')
    ;(window as unknown as { __mb?: MbHandle }).__mb = { runtime: rt, scene }

    let shoutId = 0, size = '', hudAt = 0, prev = performance.now(), frame = 0, beat = 9, step = 0, crickets = 2, know = 'home', dead = false
    const say = (text: string, bad = false) => {
      const id = ++shoutId
      setShout({ id, text, bad })
      setTimeout(() => !dead && setShout((s) => (s?.id === id ? null : s)), 2200)
    }
    rt.onNoise = (n: Noise) => {
      scene?.noise(n)
      const here = rt.here ?? rt.village.def.home, d = Math.hypot(n.x - here.x, n.y - here.y), me = rt.slot
      // My own feet are heard without waiting for the host.
      if (!(n.kind === 'step' && n.by === me)) sound.play(n.kind, n.kind === 'step' && n.mine ? 0.12 : 1 / (1 + (d / 7) ** 2), (n.x - here.x) / 9)
      if (n.kind === 'refill' || !rt.world) return
      const thief = rt.world.side === THIEF, name = rt.match.crew.find((c) => c.slot === n.by)?.name ?? t('Somebody')
      if (n.kind === 'caught') {
        if (n.by === me) say(t('Caught! The next round is on you'), true), navigator.vibrate?.(180)
        else say(thief ? t('{name} got caught', { name }) : t('{name} from {village} is caught!', { name, village: TEAMS[rt.match.crew.find((c) => c.slot === n.by)?.team ?? 0] }), thief)
      } else if (n.kind === 'saved') say(thief ? t('They saved it. Back to the start') : t(n.by === me ? 'You saved the pole!' : '{name} saved the pole!', { name }), thief)
      else if (n.kind === 'stolen') say(thief ? t('Over the border! It’s yours!') : t('They got away with it'), !thief), navigator.vibrate?.(120)
      else if (n.kind === 'flap' && n.mine) say(t('Now it wears underpants'))
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.25, (now - prev) / 1000)
      prev = now
      const input = hands.poll()
      rt.update(dt, input)
      const w = rt.world, me = rt.me, n = Math.ceil(-rt.ms / 1000)
      if (n < beat && n >= 0 && n <= 3) (beat = n), sound.play(n ? 'tick' : 'bell')
      if (rt.body && rt.ms > 0 && me?.doing === 'walk') {
        const v = Math.hypot(rt.body.vx, rt.body.vy)
        step -= dt * v
        if (step <= 0 && v > 0.4) (step = 1.45), sound.play('step', v > 2 ? 0.5 : 0.07)
      }
      if ((crickets -= dt) <= 0) (crickets = 2 + Math.random() * 5), sound.play('crickets', 0.6, Math.random() * 2 - 1)
      if (w && w.pole.know !== know) {
        if (w.side !== THIEF && w.pole.know === 'gone') say(t('The pole is gone!'), true), sound.play('lost', 0.7)
        else if (w.side !== THIEF && w.pole.know === 'seen' && know === 'home') say(t('They are at the pole!'), true)
        know = w.pole.know
      }
      const top = (bar.current?.offsetHeight ?? 60) + 8, bottom = hands.device === 'touch' ? 176 : 110, key = `${el.clientWidth}x${el.clientHeight}x${top}x${bottom}`
      if (key !== size && el.clientWidth) (size = key), scene?.resize(el.clientWidth, el.clientHeight, top, bottom)
      scene?.frame(dt)
      if (knob.current) {
        const s = hands.stick
        knob.current.style.transform = s ? `translate(${s.dx}px, ${s.dy}px)` : ''
        knob.current.parentElement!.classList.toggle('loud', !!rt.body && Math.hypot(rt.body.vx, rt.body.vy) > 2.1)
      }
      if (now - hudAt > 90 && w) {
        hudAt = now
        const here = rt.here
        setHud({ world: w, left: rt.left, ms: rt.ms, verb: rt.deed?.verb ?? null, hint: me && here && me.doing !== 'caught' ? hintFor(w, me, away(w, rt.village), toPole(w.pole, here)) : null })
      }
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
    // A new key means a new night, or a place in this one for somebody who came late.
  }, [session, match.n, view.key])

  const w = hud?.world, me = w?.mates.find((m) => m.slot === runtime.current?.slot), thief = w?.side === THIEF, before = hud ? hud.ms < 0 : true
  const mine = match.crew.find((c) => c.id === view.me)
  const touch = device === 'touch', hold = hud?.verb && HOLD.includes(hud.verb)
  return (
    <div className={`mb-night ${device} stick-${side} ${me?.doing === 'caught' ? 'out' : ''}`} ref={box}>
      <div className="mb-bar" ref={bar}>
        <span className={`mb-role t${mine?.team ?? 0}`}>
          <b>{w ? t(thief ? 'Steal it' : 'Keep watch') : ' '}</b>
          <small>{TEAMS[mine?.team ?? 0]}</small>
        </span>
        <span className="mb-table" aria-label={t('{n} crates on the table', { n: w?.crates ?? 0 })}>
          <Crate />
          <b key={w?.crates}>{w?.crates ?? ''}</b>
        </span>
        <span className={`mb-clock ${hud && hud.left < 30_000 ? 'late' : ''}`} role="timer">
          {formatClock(hud ? Math.max(0, hud.left) : match.endsAt - match.startAt)}
        </span>
        <button className="mb-icon" aria-label={t(muted ? 'Turn sound on' : 'Turn sound off')} aria-pressed={muted} onClick={sound.toggle}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor" />
            {muted ? <path d="m16 9 6 6m0-6-6 6" /> : <path d="M16 8.500c2 2 2 5 0 7M18.500 6c3.500 3.500 3.500 8.500 0 12" />}
          </svg>
        </button>
        <button className="mb-icon" aria-label={t('Menu')} onClick={onMenu}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {detour ? (
        <NoDirect />
      ) : status !== 'connected' ? (
        <p className="mb-note bad" role="status">{t('Connection lost. Looking for the others…')}</p>
      ) : (
        !before && hud?.hint && !w?.stolen && !shout && <p className="mb-note" key={hud.hint}>{hud.hint}</p>
      )}
      {shout && <p className={`mb-shout ${shout.bad ? 'bad' : ''}`} key={shout.id} role="status">{shout.text}</p>}

      {before && w && (
        <div className={`mb-intro ${thief ? 'thief' : 'watch'}`}>
          <p>{TEAMS[mine?.team ?? 0]}, {t('night {n} of 2', { n: match.night + 1 })}</p>
          <h2>{t(thief ? 'Tonight you steal' : 'Tonight you keep watch')}</h2>
          <ul>
            {thief ? (
              <>
                <li>{t(touch ? 'Sneak in. A gentle push on the stick makes no noise.' : 'Sneak in. Holding Shift makes no noise.')}</li>
                <li>{t('Lift the pole, at least two of you, and carry its middle over the border.')}</li>
                <li>{t('A watchman’s hand on the pole stops it. Tickle him.')}</li>
              </>
            ) : (
              <>
                <li>{t('Walk your rounds, listen, and shine your lantern into the corners.')}</li>
                <li>{t('Grab thieves. Get a hand on a stolen pole and hold it for three seconds.')}</li>
                <li>{t('Out of light? Stand under a street lamp.')}</li>
              </>
            )}
          </ul>
          <b className="mb-count">{Math.max(1, Math.ceil(-(hud?.ms ?? 0) / 1000))}</b>
        </div>
      )}
      {me?.doing === 'caught' && (
        <div className="mb-caught">
          <Crate />
          <p>{t('In the Wirtshaus, at your expense')}</p>
          <b>{t('Back in {n}', { n: Math.ceil(me.wait) })}</b>
        </div>
      )}
      {hud && hud.left <= 0 && !w?.stolen && <p className="mb-shout stay">{t('The sun comes up')}</p>}

      <div className="mb-stick" aria-hidden style={{ '--travel': `${TRAVEL}px` } as React.CSSProperties}>
        <i ref={knob} />
      </div>
      <button data-do="act" className={`mb-act ${hud?.verb ?? 'idle'}`} disabled={!w}>
        <svg className="mb-ring" viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="29" pathLength="1" strokeDasharray={`${me?.prog ?? 0} 1`} />
        </svg>
        <span>{before ? t('Wait') : hud?.verb ? t(SAY[hud.verb]) : me?.doing === 'giggle' ? 'Hihihi' : w?.pole.tough && thief ? t('Not again') : me && me.cool > 0 ? t(thief ? 'Pebble in {n}' : 'Whistle in {n}', { n: Math.ceil(me.cool) }) : t('Wait')}</span>
        {hold && <small>{t('hold')}</small>}
        {!touch && <kbd>{device === 'pad' ? 'A' : t('Space')}</kbd>}
      </button>
      {!touch && <p className="mb-keys">{t(device === 'pad' ? 'Tilt gently to sneak' : 'Arrows or WASD to walk, Shift to sneak')}</p>}
    </div>
  )
}
