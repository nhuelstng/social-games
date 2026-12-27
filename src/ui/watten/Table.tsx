// The beer table during a deal. From top to bottom: the slate with points and stake, the ladder (which cards
// are strong right now), the table with everybody's face, your hand, and two big buttons.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { DECK, rankOf, suitOf } from '../../game/schafkopf/cards'
import type { NewsKind, SignView, TableView } from '../../game/watten/game'
import {
  beats, BID_MS, type Call, type Card, isKritisch, KRITISCHE, leading, levelOf, ORDER, partnerOf, pressed, type Rank, type SignKind, SIGNS, SUIT_LIST, type Suit as SuitT, teamOf,
} from '../../game/watten/rules'
import { isHost } from '../party/kit'
import { CardBack, CardFace, Suit } from '../schafkopf/art'
import { Crown, EyeIcon, Face, Garland, type Gaze, Mini, type Mood, rankShort, Speaker } from './art'
import { bidSound, cardSound, useSound, winSound } from './sound'
import { at, cap, cardTitle, does, everyone, groupOf, LEVEL, rankName, SIGN, status, suitName, word } from './words'
import type { Screen } from './WtRoom'

type Props = Screen & { t: TableView }
/** So long the host waits before they may let the computer play for somebody. */
const ASLEEP = 20_000
function lastOf<T>(list: readonly T[], f: (x: T) => boolean): T | undefined {
  return [...list].reverse().find(f)
}
const callOf = (t: TableView): Call | null => (t.schlag && t.farbe ? { schlag: t.schlag, farbe: t.farbe } : null)

export function Table({ view, t, now, send }: Props) {
  const me = t.me, low = me ?? 0, call = callOf(t)
  const [faces, setFaces] = useState(false)
  const said = useSaid(t)
  const [sound, toggleSound] = useSound()
  const line = status(t, view.settings.target)
  const table = t.trick.length === 4 && t.stage === 'play' && t.turn === me ? [] : t.trick
  const asked = !!t.bid && me !== null && t.bid.team !== teamOf(me) && !t.folds.includes(me)
  const note = useNote(t, now)
  const waited = t.stage !== 'done' && !t.waiting.includes(low) && now - t.since > ASLEEP && !t.helped && t.waiting.some((x) => t.chairs[x].id !== null)
  useNoises(t)

  return (
    <div className={`wt-game ${line.mine ? 'mine' : ''} ${t.stage}`}>
      <Slate t={t} />
      <Ladder t={t} />
      <section className="wt-table" aria-label="The table">
        <Garland />
        <div className="wt-board" aria-hidden />
        {[1, 2, 3].map((pos) => <Seat key={pos} {...{ t, pos, now, said, send }} seat={(low + pos) % 4} />)}
        <Middle {...{ t, low }} />
        {said && (said.k === 'bid' ? <Shout t={t} low={low} seat={said.seat} to={Number(said.v)} /> : <Bubble t={t} low={low} {...said} />)}
        {t.bid?.by === null && <div className="wt-tight" role="status"><b>Gespannt!</b> {t.bid.team === (low % 2) ? `${everyone(t, [(low + 1) % 4, (low + 3) % 4])} need 2 more. This deal counts 3, or they fold.` : 'You need 2 more. This deal counts 3, or you fold.'}</div>}
        {t.stage === 'done' && <Outcome t={t} />}
      </section>
      <div className={`wt-line ${line.mine ? 'mine' : ''} ${note ? note.tone : ''}`}>
        {me !== null && <Me t={t} now={now} />}
        <p role="status">{note?.text ?? (me === null && t.stage !== 'done' ? `${line.text} You are in from the next deal.` : line.text)}</p>
        {isHost(view) && waited && <button className="wt-nudge" onClick={() => send({ type: 'skip' })}>Play for them</button>}
        <button className="wt-sound" aria-label={sound ? 'Sound is on' : 'Sound is off'} aria-pressed={sound} onClick={toggleSound}><Speaker on={sound} /></button>
      </div>
      {me !== null && <Hand t={t} call={call} trick={table} onPlay={(card) => send({ type: 'card', card })} />}
      {me !== null && (
        <div className="wt-do">
          {t.stage === 'done' ? <After {...{ view, t, now, send }} />
          : asked ? <Answer {...{ t, now, send }} />
          : t.stage === 'schlag' && t.turn === me ? <NameSchlag {...{ t, send }} />
          : t.stage === 'farbe' && t.turn === me ? <NameFarbe {...{ t, send }} />
          : t.stage === 'play' ? <Moves {...{ t, send }} onSign={() => setFaces(!faces)} open={faces} />
          : <p className="wt-hint">{t.hand ? 'Then it goes on.' : 'You pick up your cards once both are named.'}</p>}
        </div>
      )}
      {me !== null && (
        <aside className={`wt-signs ${faces ? 'open' : ''}`}>
          <Signs t={t} onSign={(kind) => { setFaces(false); send({ type: 'sign', kind }) }} onClose={() => setFaces(false)} />
        </aside>
      )}
    </div>
  )
}

// ---------- top: slate and ladder ----------

export function Slate({ t }: { t: TableView }) {
  const mine = (t.me ?? 0) % 2
  const side = (team: number) => {
    const tricks = t.past.filter((x) => teamOf(x.by) === team).length
    return (
      <div className={`wt-side ${team === mine ? 'us' : 'them'}`}>
        <span>{t.me === null ? t.chairs.filter((_, i) => i % 2 === team).map((c) => c.name).join(' + ') : team === mine ? 'We' : 'They'}</span>
        <b key={t.scores[team]}>{t.scores[team]}</b>
        {t.over === null && <i aria-label={`${tricks} of 3 tricks`}>{[0, 1, 2].map((k) => <em key={k} className={k < tricks ? 'on' : ''} />)}</i>}
      </div>
    )
  }
  return (
    <div className="wt-slate">
      {side(mine)}
      {t.over === null ? (
        <div className={`wt-stake ${t.stake > 2 ? 'high' : ''}`} key={t.stake}>
          <b>{t.stake}</b>
          <span>this deal</span>
        </div>
      ) : (
        <ol className="wt-tally">{t.slate.map((x, i) => <li key={i} className={x.team === mine ? 'us' : 'them'}>{x.points}</li>)}</ol>
      )}
      {side(1 - mine)}
    </div>
  )
}

/** The strong cards of this deal, best first: yours are ringed, what is gone is struck out. */
function Ladder({ t }: { t: TableView }) {
  const call = callOf(t)
  const gone = new Set([...t.past.flatMap((x) => x.cards), ...t.trick].map((x) => x.card))
  const state = (c: Card) => (gone.has(c) ? 'gone' : t.hand?.includes(c) ? 'mine' : '')
  const label = (c: Card) => `${cardTitle(c)}${gone.has(c) ? ', played' : t.hand?.includes(c) ? ', yours' : ''}`
  const minis = (cards: Card[]) => cards.map((c) => <Mini key={c} card={c} className={state(c)} label={label(c)} />)
  const of = (level: string) => (call ? DECK.filter((c) => levelOf(c, call) === level) : [])
  const right = of('rechte')
  return (
    <section className={`wt-ladder ${call ? 'full' : ''}`} aria-label="Which cards are strong, best first">
      <Rung kind="krit" name="Kritische" why="Beat everything, in this order. In every deal.">{minis([...KRITISCHE])}</Rung>
      {t.schlag && !call && <Rung kind="schlag" name="Schlag" why="All four of this rank are strong."><span className="wt-rank">{rankName(t.schlag)}</span></Rung>}
      {!t.schlag && <p className="wt-ladder-hint">Always the strongest. The Schlag and the Farbe come next.</p>}
      {call && right.length > 0 && <Rung kind="rechte" name="Rechte" why={`The ${rankName(call.schlag)} in ${suitName(call.farbe)}: Schlag and trump in one.`}>{minis(right)}</Rung>}
      {call && <Rung kind="schlag" name="Schläge" why={`Every other ${rankName(call.schlag)}. Equal: the first one played wins.`}>{minis(of('schlag'))}</Rung>}
      {call && (
        <Rung kind="trump" name={`Trumps: ${suitName(call.farbe)}`} why="Beat every other suit.">
          <Suit s={call.farbe} size={19} />
          {ORDER.map((r) => `${call.farbe}${r}` as Card).filter((c) => levelOf(c, call) === 'trump').map((c) => (
            <span key={c} className={`wt-letter ${state(c)}`} role="img" aria-label={label(c)}>{rankShort(rankOf(c))}</span>
          ))}
        </Rung>
      )}
      {call && <p className="wt-rest">Then the suit that was led. Any other card can’t win.</p>}
    </section>
  )
}
const Rung = ({ kind, name, why, children }: { kind: string; name: string; why: string; children: ReactNode }) => (
  <div className={`wt-rung ${kind}`}>
    <span>{name}</span>
    <div>{children}</div>
    <p>{why}</p>
  </div>
)

// ---------- faces ----------

/** Where a face looks on the screen: seats are at the bottom, left, top, right. */
const SPOT: Gaze[] = [[0, 1], [-1, 0], [0, -1], [1, 0]]
function gazeOf(t: TableView, seat: number, now: number, low: number): Gaze {
  const pos = (s: number) => (s - low + 4) % 4
  const look = lastOf(t.looks, (l) => l.seat === seat && now < l.until)
  const target = look ? look.at : t.bid?.by != null && t.bid.by !== seat ? t.bid.by : t.turn !== seat ? t.turn : null
  if (target === null) return [0, 0.8]
  const [x, y] = SPOT[pos(target)], [a, b] = SPOT[pos(seat)]
  const k = look ? 1.1 : 0.75
  return [Math.sign(x - a) * k, Math.sign(y - b) * k]
}
/** The face somebody pulls right now, as far as I may know. */
function moodOf(t: TableView, seat: number, now: number): Mood | 'twitch' {
  const sign = lastOf(t.signs, (s) => s.seat === seat && now < s.until + (s.kind ? 500 : 0))
  if (sign) return sign.kind ?? 'twitch'
  if (t.result) return t.result.team === teamOf(seat) ? 'glad' : 'sad'
  return t.bid?.by === seat ? 'shout' : 'calm'
}
/** What this seat has let on so far, without what has been played since. */
function known(t: TableView, seat: number): SignKind[] {
  const call = callOf(t)
  if (!call) return []
  const out = [...t.past.flatMap((x) => x.cards), ...t.trick].filter((x) => x.seat === seat).map((x) => levelOf(x.card, call) as string)
  return [...new Set(t.signs.flatMap((s) => (s.seat === seat && s.kind && s.kind !== 'scratch' ? [s.kind] : [])))].filter((k) => !out.includes(k))
}

function Seat({ t, seat, pos, now, said, send }: { t: TableView; seat: number; pos: number; now: number; said: Said | null; send: Screen['send'] }) {
  const c = t.chairs[seat], low = t.me ?? 0, foe = t.me !== null && pos !== 2
  const mood = moodOf(t, seat, now), twitch = mood === 'twitch'
  const spent = t.looks.some((l) => l.seat === seat && l.trick === t.past.length)
  const watching = t.looks.some((l) => l.seat === seat && l.at === t.me && now < l.until)
  const watched = t.looks.some((l) => l.seat === t.me && l.at === seat && now < l.until)
  const turn = t.waiting.includes(seat)
  const cls = ['wt-seat', `p${pos}`, turn && 'turn', twitch && 'twitch', watched && 'watched', c.away && 'away'].filter(Boolean).join(' ')
  const inside = (
    <>
      <span className="wt-portrait"><Face face={c.face} mood={twitch ? 'calm' : said?.k === 'bid' && said.seat === seat ? 'shout' : mood} gaze={gazeOf(t, seat, now, low)} /></span>
      <span className="wt-plate">
        <b>{c.name}</b>
      </span>
      {t.stage === 'play' && foe && <span className="wt-eyes-left"><EyeIcon open={!spent} /></span>}
    </>
  )
  const tags = known(t, seat)
  return (
    <div className={cls}>
      {foe && t.stage === 'play' ? (
        <button className="wt-look" disabled={!t.mayLook} onClick={() => send({ type: 'look', at: seat })} aria-label={`${c.name}${twitch ? ' is up to something' : ''}. ${t.mayLook ? 'Look at them' : 'You have already looked this trick'}. ${spent ? 'Has used up their look' : 'May still look'}`}>{inside}</button>
      ) : (
        <div className="wt-look">{inside}</div>
      )}
      {twitch && foe && t.mayLook && <span className="wt-psst">Look!</span>}
      {watching && <span className="wt-psst eyes">looks at you</span>}
      <span className="wt-cards" aria-label={`${t.counts[seat]} cards`}>{Array.from({ length: t.counts[seat] }, (_, i) => <i key={i} />)}</span>
      {(tags.length > 0 || t.dealer === seat || c.away) && (
        <span className="wt-tags">
          {t.dealer === seat && <em className="dealer">dealer</em>}
          {c.away && <em className="dealer">offline</em>}
          {tags.map((k) => <em key={k} className={k === 'maxi' || k === 'belli' || k === 'spitz' ? 'krit' : k === 'trumps' ? 'trump' : k} title={SIGN[k].says}>{SIGN[k].chip}</em>)}
        </span>
      )}
    </div>
  )
}

function Me({ t, now }: { t: TableView; now: number }) {
  const me = t.me!, mood = moodOf(t, me, now)
  return (
    <span className={`wt-me ${mood !== 'calm' && mood !== 'shout' && !t.result ? 'big' : ''}`}>
      <Face face={t.chairs[me].face} mood={mood === 'twitch' ? 'calm' : mood} gaze={gazeOf(t, me, now, me)} />
      {t.dealer === me && <em>dealer</em>}
    </span>
  )
}

/** News about signs for a moment: caught, seen, or looked in vain. */
function useNote(t: TableView, now: number): { text: string; tone: string } | null {
  const me = t.me
  if (me === null || t.stage !== 'play') return null
  const last = (f: (s: SignView) => boolean) => lastOf(t.signs, (s) => f(s) && now < s.until + 2200)
  const mine = last((s) => s.seat === me && !!s.caught?.length)
  if (mine) return { text: `${everyone(t, mine.caught!)} saw that!`, tone: 'bad' }
  const caught = last((s) => teamOf(s.seat) !== teamOf(me) && !!s.kind)
  if (caught) return { text: `Caught! ${at(t, caught.seat)}: “${SIGN[caught.kind!].says}”`, tone: 'good' }
  const partner = last((s) => s.seat === partnerOf(me))
  if (partner) return { text: `${at(t, partner.seat)}: “${SIGN[partner.kind!].says}”${partner.caught?.length ? `. ${everyone(t, partner.caught)} saw it` : ''}`, tone: 'good' }
  const look = lastOf(t.looks, (l) => l.seat === me && now < l.until)
  if (look) return { text: `You keep an eye on ${at(t, look.at)}…`, tone: '' }
  return null
}

// ---------- the middle of the table ----------

function Middle({ t, low }: { t: TableView; low: number }) {
  const call = callOf(t)
  // Someone leads next: the old trick stays until then, the winner's card on top.
  if (t.trick.length && call) {
    const best = leading(t.trick, call)
    const done = t.trick.length === 4
    return (
      <div className={`wt-trick ${done ? 'done' : ''}`}>
        {t.trick.map((p) => (
          <div key={p.card} className={`wt-played p${(p.seat - low + 4) % 4} ${p === best ? 'best' : ''}`}>
            {p === best && <Crown />}
            <CardFace card={p.card} />
          </div>
        ))}
        {pressed(t.trick, t.past.length, call) && <p className="wt-press">Trumpf oder Kritisch!</p>}
        {done && t.stage === 'play' && <p className="wt-press">{does(t, best.seat, 'take')} it</p>}
      </div>
    )
  }
  if (t.stage === 'play' && call) {
    const right = `${call.farbe}${call.schlag}` as Card
    return (
      <div className="wt-called" key="called">
        <CardFace card={right} />
        <p>
          <b>{rankName(call.schlag)}</b> and <b>{suitName(call.farbe)}</b>
          <small>{isKritisch(right) ? 'That one is a Kritischer anyway, so there is no Rechte.' : 'This is the Rechte. Only the Kritische beat it.'}</small>
        </p>
      </div>
    )
  }
  if (t.stage === 'done') return null
  return (
    <div className="wt-called waiting">
      <CardBack />
      <p>
        {t.schlag ? <><b>{rankName(t.schlag)}</b> it is</> : <b>What is strong?</b>}
        <small>{t.schlag ? `Now ${t.turn === t.me ? 'you name' : `${at(t, t.turn)} names`} the suit.` : `First the Schlag, then the Farbe.`}</small>
      </p>
    </div>
  )
}

interface Said {
  id: string
  seat: number
  k: NewsKind
  v?: string | number
}
/** What was said last, for as long as one listens. */
function useSaid(t: TableView): Said | null {
  const last = t.news.at(-1), id = last ? `${t.no}/${last.n}` : ''
  const seen = useRef(id)
  const [show, setShow] = useState<Said | null>(null)
  useEffect(() => {
    if (!last || seen.current === id) return
    seen.current = id
    setShow({ ...last, id })
    if (last.k === 'bid') bidSound()
    const timer = setTimeout(() => setShow(null), last.k === 'bid' ? 1500 : 2100)
    return () => clearTimeout(timer)
    // The news only changes together with its number.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  return show
}
const OUT_LOUD: Record<NewsKind, (v: string | number | undefined) => string> = {
  schlag: (v) => `${rankName(v as Rank)}!`,
  farbe: (v) => `${suitName(v as SuitT)}!`,
  bid: () => '',
  stay: () => 'We stay!',
  fold: () => 'Take it.',
  fresh: () => 'New cards?',
  yes: () => 'Fine, new cards.',
  no: () => 'No, we play.',
}
const Bubble = ({ low, seat, k, v, id }: Said & { t: TableView; low: number }) => <div key={id} className={`wt-bubble p${(seat - low + 4) % 4}`}>{OUT_LOUD[k](v)}</div>

function Shout({ t, low, seat, to }: { t: TableView; low: number; seat: number; to: number }) {
  return (
    <div className={`wt-shout p${(seat - low + 4) % 4} ${teamOf(seat) === low % 2 ? 'us' : 'them'}`} role="alert">
      <svg viewBox="0 0 220 140" preserveAspectRatio="none" aria-hidden><path d="M110 2l14 18 22-14 6 20 28-10-3 21 35-2-16 19 20 14-24 9 16 20-31-2 4 23-29-11-6 24-22-15-14 22-14-22-22 15-6-24-29 11 4-23-31 2 16-20L0 67l20-14L4 34l35 2-3-21 28 10 6-20 22 14z" /></svg>
      <p>
        <small>{at(t, seat)}:</small>
        <b>{to === 3 ? 'I bid three!' : `${cap(word(to))}!`}</b>
      </p>
    </div>
  )
}

function Outcome({ t }: { t: TableView }) {
  const r = t.result!, mine = (t.me ?? 0) % 2, us = r.team === mine
  const names = (team: number) => t.chairs.filter((_, i) => i % 2 === team).map((c) => c.name).join(' and ')
  const tricks = [0, 1].map((k) => t.past.filter((x) => teamOf(x.by) === k).length)
  const why = r.how === 'fold' ? (t.me === null ? `${names(1 - r.team)} folded.` : us ? 'They folded. Nobody has to know what you had.' : 'You folded.') : `${tricks[r.team]} tricks to ${tricks[1 - r.team]}.`
  return (
    <div className={`wt-outcome ${us ? 'us' : 'them'} ${r.how}`} role="status">
      <h2>{t.me === null ? `${names(r.team)} take it` : us ? 'We take it' : 'They take it'}</h2>
      <b className="wt-plus">+{r.points}</b>
      <p>{why}</p>
      {t.shown.map((x) => (
        <div key={x.seat} className="wt-shown">
          <span>{x.seat === t.me ? 'You had' : `${at(t, x.seat)} had`}</span>
          {x.cards.map((c) => <CardFace key={c} card={c} />)}
        </div>
      ))}
    </div>
  )
}

// ---------- your side ----------

function Hand({ t, call, trick, onPlay }: { t: TableView; call: Call | null; trick: TableView['trick']; onPlay: (c: Card) => void }) {
  const [sent, setSent] = useState<Card | null>(null)
  const my = t.stage === 'play' && t.turn === t.me && !t.bid
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(null), 1500)
    return () => clearTimeout(timer)
  }, [sent])
  if (!t.hand) return <ul className="wt-hand closed" aria-label="Your cards, still face down">{Array.from({ length: t.counts[t.me!] }, (_, i) => <li key={i}><CardBack /></li>)}</ul>
  return (
    <ul className={`wt-hand ${my ? 'my' : ''}`} aria-label="Your cards">
      {t.hand.map((c) => {
        const level = call && levelOf(c, call), ok = my && t.legal.includes(c)
        const group = level ? groupOf(level) : isKritisch(c) ? 'krit' : t.schlag === rankOf(c) ? 'schlag' : 'plain'
        const name = level ? LEVEL[level] : isKritisch(c) ? 'Kritisch' : t.schlag === rankOf(c) ? 'Schlag' : ''
        const takes = ok && call && trick.length > 0 && beats(c, trick, call)
        return (
          <li key={c} className={`${group} ${my && !ok ? 'off' : ''} ${sent === c ? 'sent' : ''}`} data-c={c}>
            <button disabled={!ok || sent !== null} onClick={() => { setSent(c); onPlay(c) }} aria-label={`${cardTitle(c)}${name && `, ${name}`}${takes ? ', would take the trick' : ''}`}>
              {takes && <Crown />}
              <CardFace card={c} />
              <span className="wt-level">{name || ' '}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Moves({ t, send, onSign, open }: { t: TableView; send: Screen['send']; onSign: () => void; open: boolean }) {
  const own = t.bid && t.bid.team === teamOf(t.me!)
  const why = t.stage !== 'play' || t.canRaise !== null ? '' : own ? 'your bid is out' : t.raised === teamOf(t.me!) ? 'their turn to bid' : t.bid ? 'wait for your partner' : `${t.stake} is enough for you to win`
  return (
    <div className="wt-two">
      <button className="btn secondary wt-pull" disabled={!t.maySign} aria-expanded={open} onClick={onSign}>
        {t.maySign ? 'Pull a face' : 'Face pulled'}
        <small>{t.maySign ? 'for your partner' : 'next one next trick'}</small>
      </button>
      <button className="btn primary wt-raise" disabled={t.canRaise === null} onClick={() => t.canRaise !== null && send({ type: 'raise', to: t.canRaise })}>
        {t.canRaise ? `I bid ${word(t.canRaise)}!` : 'No bid now'}
        <small>{t.canRaise ? `now it counts ${t.stake}` : why}</small>
      </button>
    </div>
  )
}

function Answer({ t, now, send }: Pick<Props, 't' | 'now' | 'send'>) {
  const bid = t.bid!, left = Math.max(0, bid.endsAt - now)
  return (
    <div className="wt-answer">
      <div className="wt-fuse" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds, then you stay`}><i style={{ transform: `scaleX(${left / BID_MS})` }} /></div>
      <button className="btn wt-fold" onClick={() => send({ type: 'answer', to: bid.to, yes: false })}>Fold<small>they get {t.stake}</small></button>
      <button className="btn wt-stay" onClick={() => send({ type: 'answer', to: bid.to, yes: true })}>Stay<small>for {bid.to}</small></button>
      {t.canRaise !== null && <button className="btn primary wt-raise" onClick={() => send({ type: 'raise', to: t.canRaise! })}>{cap(word(t.canRaise))}!<small>raise back</small></button>}
    </div>
  )
}

function NameSchlag({ t, send }: Pick<Props, 't' | 'send'>) {
  if (t.asked === 'open')
    return (
      <div className="wt-two">
        <button className="btn secondary" onClick={() => send({ type: 'freshly', yes: false })}>No, we play<small>keep these</small></button>
        <button className="btn primary" onClick={() => send({ type: 'freshly', yes: true })}>New cards<small>five for each of you</small></button>
      </div>
    )
  return (
    <>
      <div className="wt-ranks">
        {ORDER.map((r) => {
          const n = t.hand!.filter((c) => rankOf(c) === r && !isKritisch(c)).length
          return <button key={r} className={`wt-pick n${n}`} onClick={() => send({ type: 'schlag', rank: r })}><b>{rankName(r)}</b><small>{n ? `you have ${n}` : 'none'}</small></button>
        })}
      </div>
      {t.canAsk && <button className="wt-ask" onClick={() => send({ type: 'fresh' })}>Bad cards? Ask {at(t, t.dealer)} for new ones</button>}
    </>
  )
}
function NameFarbe({ t, send }: Pick<Props, 't' | 'send'>) {
  return (
    <div className="wt-suits">
      {SUIT_LIST.map((s) => {
        const call = { schlag: t.schlag!, farbe: s }, right = t.hand!.some((c) => levelOf(c, call) === 'rechte')
        const n = t.hand!.filter((c) => suitOf(c) === s && levelOf(c, call) === 'trump').length
        return (
          <button key={s} className={`wt-pick n${right ? 2 : n ? 1 : 0}`} onClick={() => send({ type: 'farbe', suit: s })}>
            <Suit s={s} size={30} />
            <b>{suitName(s)}</b>
            <small>{[right && 'the Rechte', n > 0 && `${n} trump${n > 1 ? 's' : ''}`].filter(Boolean).join(' + ') || 'nothing'}</small>
          </button>
        )
      })}
    </div>
  )
}

function After({ view, t, now, send }: Props) {
  const ready = t.ready.includes(view.me), left = Math.max(0, Math.ceil((t.nextAt - now) / 1000))
  const last = Math.max(...t.scores) >= view.settings.target
  const others = t.chairs.filter((c) => c.id && c.id !== view.me && !c.away && !t.ready.includes(c.id)).map((c) => c.name)
  return (
    <div className="wt-two">
      {!last && t.counts[t.me!] > 0 && <button className="btn secondary" disabled={t.shown.some((x) => x.seat === t.me)} onClick={() => send({ type: 'show' })}>Show my cards<small>if you must</small></button>}
      <button className="btn primary" disabled={ready} onClick={() => send({ type: 'next' })}>
        {ready ? 'Coming up' : last ? 'And that is the match' : 'Next deal'}
        <small>{ready && others.length ? `waiting for ${others.join(', ')}` : `goes on in ${left}`}</small>
      </button>
    </div>
  )
}

/** Your own face eight times over. Says which of them would be a lie. */
function Signs({ t, onSign, onClose }: { t: TableView; onSign: (k: SignKind) => void; onClose: () => void }) {
  const call = callOf(t), face = t.chairs[t.me!].face
  const have = (k: SignKind) => {
    if (!call || !t.hand) return true
    const levels = t.hand.map((c) => levelOf(c, call))
    if (k === 'scratch') return true
    if (k === 'trumps') return levels.filter((l) => l === 'trump').length > 1
    if (k === 'blank') return levels.every((l) => l === 'plain')
    return levels.includes(k)
  }
  const foes = t.me === null ? [] : [(t.me + 1) % 4, (t.me + 3) % 4].filter((s) => !t.looks.some((l) => l.seat === s && l.trick === t.past.length))
  return (
    <>
      <header>
        <h3>A face for {at(t, partnerOf(t.me!))}</h3>
        <button className="wt-close" onClick={onClose} aria-label="Close">×</button>
      </header>
      <p>{t.stage !== 'play' ? 'One face per trick, once Schlag and Farbe are named.' : !t.maySign ? 'One face per trick. The next one after this one.' : foes.length ? `${everyone(t, foes)} could still look up this trick.` : 'Nobody can look any more this trick. Now!'}</p>
      <ul>
        {SIGNS.map((k) => (
          <li key={k}>
            <button className={have(k) ? '' : 'lie'} disabled={!t.maySign} onClick={() => onSign(k)} aria-label={`${SIGN[k].does}: ${SIGN[k].says}${have(k) ? '' : '. That would be a lie'}`}>
              <Face face={face} mood={k} />
              <b>{cap(SIGN[k].chip)}</b>
              <small>{!have(k) ? 'a lie' : k === 'scratch' ? 'says nothing' : SIGN[k].does}</small>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function useNoises(t: TableView) {
  const played = t.past.length * 4 + (t.trick.length % 4), was = useRef(played), over = useRef(t.stage)
  useEffect(() => {
    if (played > was.current) cardSound()
    was.current = played
    if (t.stage === 'done' && over.current !== 'done' && t.result?.team === teamOf(t.me ?? 0)) winSound()
    over.current = t.stage
  }, [played, t.stage, t.result, t.me])
}
