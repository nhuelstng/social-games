// A card while it is open.
import { useEffect, useRef, useState } from 'react'
import { CARDS } from '../../game/hock/cards'
import { type Answer, cardOf, SECONDS } from '../../game/hock/game'
import { num, t } from '../../lang'
import { isHost, nameOf, Timer } from '../party/kit'
import { Card } from './Card'
import { People, type RoundScreen, textOf } from './HockRoom'
import { names } from './words'

export function Ask(s: RoundScreen) {
  const { view, r, now, send } = s
  const say = (answer: Answer) => send({ type: 'answer', n: r.n, answer })
  const inIt = r.ids.includes(view.me), about = r.who.includes(view.me), said = r.mine !== undefined
  const waiting = (r.kind === 'regel' ? r.who : r.kind === 'paar' ? [] : r.ids.filter((id) => !(r.kind === 'schwindel' && r.who.includes(id))))
    .filter((id) => !r.done.includes(id) && view.players.find((p) => p.id === id)?.connected)
  const canPass = inIt && !['schnell', 'paar', 'regel'].includes(r.kind) && !(r.kind === 'schwindel' && about)
  const canSwap = cardOf(r.kind, 0) && (about || isHost(view))

  if (r.kind === 'schnell') return inIt ? <Prost key={r.n} {...s} /> : <Card {...s}><p className="hk-note">{t('You’re in from the next card.')}</p></Card>
  return (
    <>
      <Card {...s} timer={<Timer endsAt={r.endsAt} total={SECONDS[r.kind] * 1000} now={now} />}>
        <Question {...s} say={say} />
        {inIt || <p className="hk-note">{t('You’re in from the next card.')}</p>}
      </Card>
      <div className="hk-foot">
        {canPass && <button className={`btn ghost ${r.mine === null ? 'on' : ''}`} aria-pressed={r.mine === null} onClick={() => say(null)}>{r.mine === null ? t('Passed. That’s fine.') : t('Pass')}</button>}
        {canSwap && <button className="btn ghost" onClick={() => send({ type: 'swap', n: r.n })}>{t('Another card')}</button>}
        {isHost(view) && <button className="btn ghost" onClick={() => send({ type: 'next', n: r.n, phase: 'ask' })}>{t('Don’t wait')}</button>}
      </div>
      {(said || about) && waiting.length > 0 && !waiting.includes(view.me) && <p className="hk-note" role="status">{t('Waiting for {names}', { names: names(view, waiting) })}</p>}
    </>
  )
}

function Question({ view, r, send, say }: RoundScreen & { say: (a: Answer) => void }) {
  const card = cardOf(r.kind, r.card)!, text = textOf(view, r)
  const [one] = r.who, about = r.who.includes(view.me), off = !r.ids.includes(view.me)
  const pick = (options: readonly (readonly [Answer, string])[]) => (
    <div className={`hk-options n${options.length}`}>
      {options.map(([v, label]) => (
        <button key={label} className={r.mine === v ? 'on' : ''} aria-pressed={r.mine === v} disabled={off} onClick={() => say(v)}>{label}</button>
      ))}
    </div>
  )
  switch (r.kind) {
    case 'wer':
      return <><h2><small>{t('Who of us')}</small>{text}</h2>{off || <People view={view} ids={r.ids.filter((id) => view.players.some((p) => p.id === id))} picked={r.mine} onPick={say} />}</>
    case 'nia':
      return <><h2><small>{t('I have never')}</small>{text}</h2>{pick([[true, t('I have')], [false, t('Never')]])}</>
    case 'oder':
      return <><h2>{text}</h2>{pick(card[2]!.map((o, i) => [i, t(o)] as const))}</>
    case 'kennst':
      return (
        <>
          <h2>{text}</h2>
          <p className="hk-note">{about ? t('This is about you. Answer honestly, they’re guessing.') : t('{name} is answering too. What do you think?', { name: nameOf(view, one) })}</p>
          {pick(card[2]!.map((o, i) => [i, t(o)] as const))}
        </>
      )
    case 'zahl':
      return <Honest key={r.n} off={off} text={text} most={r.ids.length} mine={r.mine} say={say} />
    case 'schwindel':
      return about ? (
        <>
          <h2><small>{t('Tell the table')}</small>{text}</h2>
          <p className={`hk-secret ${r.lie ? 'lie' : ''}`}><b>{t(r.lie ? 'Make it up' : 'Tell the truth')}</b>{t(r.lie ? 'Not a word of it may be true. Keep a straight face.' : 'Exactly as it was. It may sound like a lie.')}</p>
          <p className="hk-note">{t('Only you can see this. Take a minute, let them ask questions, then they vote.')}</p>
        </>
      ) : (
        <>
          <h2><small>{t('{name} tells you', { name: nameOf(view, one) })}</small>{text}</h2>
          <p className="hk-note">{t('Listen, ask nosy questions, then decide.')}</p>
          {pick([[true, t('It’s true')], [false, t('Made up')]])}
        </>
      )
    case 'paar':
      return (
        <>
          <h2><small>{names(view, r.who, true)}</small>{text}</h2>
          <p className="hk-note">{t(about ? 'Find something that’s true for both of you, and for nobody else here. Then say it out loud.' : 'They’re looking for something that’s true for only the two of them. If it’s true for you as well, say so!')}</p>
          {about && pick([[true, t('Found something')], [false, t('We give up')]])}
        </>
      )
    case 'regel':
      return about ? (
        <>
          <h2><small>{t('You’re the Wirt')}</small>{t('Which rule holds from now on?')}</h2>
          <div className="hk-options">{r.offer.map((i) => <button key={i} onClick={() => send({ type: 'answer', n: r.n, answer: i })}>{t(CARDS.regel[i][0])}</button>)}</div>
        </>
      ) : (
        <h2><small>{t('New house rule')}</small>{t('{name} is choosing one for all of you.', { name: nameOf(view, one) })}</h2>
      )
    default:
      return null
  }
}

/** Yes or no first, then how many. Only goes out once both are there. */
function Honest({ text, most, mine, off, say }: { text: string; most: number; mine: Answer | undefined; off: boolean; say: (a: Answer) => void }) {
  const old = Array.isArray(mine) ? mine : null
  const [yes, setYes] = useState<boolean | null>(old?.[0] ?? null)
  const guess = old?.[1] ?? null
  const both = (y: boolean, n: number | null) => {
    setYes(y)
    if (n !== null) say([y, n])
  }
  return (
    <>
      <h2><small>{t('Honestly now')}</small>{text}</h2>
      <div className="hk-options n2">
        {[true, false].map((y) => <button key={`${y}`} className={yes === y ? 'on' : ''} aria-pressed={yes === y} disabled={off} onClick={() => both(y, guess)}>{t(y ? 'Yes' : 'No')}</button>)}
      </div>
      <p className="hk-note">{t(yes === null ? 'Nobody will ever see this, not even at the end.' : 'And how many of you say yes, you included?')}</p>
      {yes !== null && (
        <div className="hk-numbers" role="radiogroup" aria-label={t('How many say yes?')}>
          {Array.from({ length: most + 1 }, (_, n) => <button key={n} role="radio" aria-checked={guess === n} className={guess === n ? 'on' : ''} onClick={() => say([yes, n])}>{n}</button>)}
        </div>
      )}
    </>
  )
}

/** Measured on this phone from the moment it shows, so a slow line is nobody's fault. */
function Prost({ r, now, send, ...s }: RoundScreen) {
  const [go, setGo] = useState(false)
  const from = useRef(0), wait = useRef(r.goAt - now)
  const said = r.mine !== undefined
  useEffect(() => {
    let frame = 0
    const timer = setTimeout(() => {
      setGo(true)
      // Counts from the picture, not from the plan to draw it.
      frame = requestAnimationFrame(() => (from.current = performance.now()))
      navigator.vibrate?.(60)
    }, Math.max(0, wait.current))
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [])
  const tap = () => {
    if (said) return
    send({ type: 'answer', n: r.n, answer: go ? Math.max(0, Math.min(60_000, Math.round(performance.now() - (from.current || performance.now())))) : -1 })
  }
  const mine = r.mine as number | undefined
  return (
    <Card r={r} now={now} send={send} {...s}>
      <button className={`hk-prost ${go ? 'go' : ''}`} onPointerDown={tap} onClick={(e) => e.detail === 0 && tap()}>
        <span className="hk-clink" aria-hidden />
        <b>{said ? (mine === -1 ? t('Too early!') : `${num(mine! / 1000, 2)} s`) : go ? 'PROST!' : t('Wait …')}</b>
        <small>{t(said ? (mine === -1 ? 'That’s a stroke.' : 'Let’s see the others.') : go ? 'Tap!' : 'Tap when it says Prost. Not before.')}</small>
      </button>
    </Card>
  )
}
