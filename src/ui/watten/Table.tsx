// The beer table during a deal. From top to bottom: the slate with points and stake, the ladder (which cards
// are strong right now), the table with everybody's face, your hand, and two big buttons.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { DECK, rankOf, suitOf } from '../../game/schafkopf/cards'
import type { NewsKind, SignView, TableView } from '../../game/watten/game'
import {
  beats, BID_MS, type Call, type Card, isKritisch, KRITISCHE, leading, levelOf, ORDER, partnerOf, pressed, type Rank, type SignKind, SIGNS, SUIT_LIST, type Suit as SuitT, teamOf,
} from '../../game/watten/rules'
import { listOf, look, t } from '../../lang'
import { rich } from '../../lang/rich'
import { isHost } from '../party/kit'
import { CardBack, CardFace, Suit } from '../schafkopf/art'
import { Crown, EyeIcon, Face, Garland, type Gaze, Mini, type Mood, rankShort, Speaker } from './art'
import { bidSound, cardSound, useSound, winSound } from './sound'
import { at, cap, cardTitle, everyone, groupOf, LEVEL, rankName, SIGN, status, suitName, word } from './words'
import type { Screen } from './WtRoom'

type Props = Screen & { tb: TableView }
/** So long the host waits before they may let the computer play for somebody. */
const ASLEEP = 20_000
function lastOf<T>(list: readonly T[], f: (x: T) => boolean): T | undefined {
  return [...list].reverse().find(f)
}
const callOf = (tb: TableView): Call | null => (tb.schlag && tb.farbe ? { schlag: tb.schlag, farbe: tb.farbe } : null)

export function Table({ view, tb, now, send }: Props) {
  const me = tb.me, low = me ?? 0, call = callOf(tb)
  const [faces, setFaces] = useState(false)
  const said = useSaid(tb)
  const [sound, toggleSound] = useSound()
  const line = status(tb, view.settings.target)
  const table = tb.trick.length === 4 && tb.stage === 'play' && tb.turn === me ? [] : tb.trick
  const asked = !!tb.bid && me !== null && tb.bid.team !== teamOf(me) && !tb.folds.includes(me)
  const note = useNote(tb, now)
  const waited = tb.stage !== 'done' && !tb.waiting.includes(low) && now - tb.since > ASLEEP && !tb.helped && tb.waiting.some((x) => tb.chairs[x].id !== null)
  useNoises(tb)

  return (
    <div className={`wt-game ${line.mine ? 'mine' : ''} ${tb.stage}`}>
      <Slate tb={tb} />
      <Ladder tb={tb} />
      <section className="wt-table" aria-label={t('The table')}>
        <Garland />
        <div className="wt-board" aria-hidden />
        {[1, 2, 3].map((pos) => <Seat key={pos} {...{ tb, pos, now, said, send }} seat={(low + pos) % 4} />)}
        <Middle {...{ tb, low }} />
        {said && (said.k === 'bid' ? <Shout tb={tb} low={low} seat={said.seat} to={Number(said.v)} /> : <Bubble tb={tb} low={low} {...said} />)}
        {tb.bid?.by === null && <div className="wt-tight" role="status">{tb.bid.team === (low % 2) ? rich('<b>Gespannt!</b> {names} need 2 more. This deal counts 3, or they fold.', { names: everyone(tb, [(low + 1) % 4, (low + 3) % 4]) }) : rich('<b>Gespannt!</b> You need 2 more. This deal counts 3, or you fold.')}</div>}
        {tb.stage === 'done' && <Outcome tb={tb} />}
      </section>
      <div className={`wt-line ${line.mine ? 'mine' : ''} ${note ? note.tone : ''}`}>
        {me !== null && <Me tb={tb} now={now} />}
        <p role="status">{note?.text ?? (me === null && tb.stage !== 'done' ? `${line.text} ${t('You are in from the next deal.')}` : line.text)}</p>
        {isHost(view) && waited && <button className="wt-nudge" onClick={() => send({ type: 'skip' })}>{t('Play for them')}</button>}
        <button className="wt-sound" aria-label={t(sound ? 'Sound is on' : 'Sound is off')} aria-pressed={sound} onClick={toggleSound}><Speaker on={sound} /></button>
      </div>
      {me !== null && <Hand tb={tb} call={call} trick={table} onPlay={(card) => send({ type: 'card', card })} />}
      {me !== null && (
        <div className="wt-do">
          {tb.stage === 'done' ? <After {...{ view, tb, now, send }} />
          : asked ? <Answer {...{ tb, now, send }} />
          : tb.stage === 'schlag' && tb.turn === me ? <NameSchlag {...{ tb, send }} />
          : tb.stage === 'farbe' && tb.turn === me ? <NameFarbe {...{ tb, send }} />
          : tb.stage === 'play' ? <Moves {...{ tb, send }} onSign={() => setFaces(!faces)} open={faces} />
          : <p className="wt-hint">{t(tb.hand ? 'Then it goes on.' : 'You pick up your cards once both are named.')}</p>}
        </div>
      )}
      {me !== null && (
        <aside className={`wt-signs ${faces ? 'open' : ''}`}>
          <Signs tb={tb} onSign={(kind) => { setFaces(false); send({ type: 'sign', kind }) }} onClose={() => setFaces(false)} />
        </aside>
      )}
    </div>
  )
}

// ---------- top: slate and ladder ----------

export function Slate({ tb }: { tb: TableView }) {
  const mine = (tb.me ?? 0) % 2
  const side = (team: number) => {
    const tricks = tb.past.filter((x) => teamOf(x.by) === team).length
    return (
      <div className={`wt-side ${team === mine ? 'us' : 'them'}`}>
        <span>{tb.me === null ? tb.chairs.filter((_, i) => i % 2 === team).map((c) => c.name).join(' + ') : t(team === mine ? 'We' : 'They')}</span>
        <b key={tb.scores[team]}>{tb.scores[team]}</b>
        {tb.over === null && <i aria-label={t('{n} of 3 tricks', { n: tricks })}>{[0, 1, 2].map((k) => <em key={k} className={k < tricks ? 'on' : ''} />)}</i>}
      </div>
    )
  }
  return (
    <div className="wt-slate">
      {side(mine)}
      {tb.over === null ? (
        <div className={`wt-stake ${tb.stake > 2 ? 'high' : ''}`} key={tb.stake}>
          <b>{tb.stake}</b>
          <span>{t('this deal')}</span>
        </div>
      ) : (
        <ol className="wt-tally">{tb.slate.map((x, i) => <li key={i} className={x.team === mine ? 'us' : 'them'}>{x.points}</li>)}</ol>
      )}
      {side(1 - mine)}
    </div>
  )
}

/** The strong cards of this deal, best first: yours are ringed, what is gone is struck out. */
function Ladder({ tb }: { tb: TableView }) {
  const call = callOf(tb)
  const gone = new Set([...tb.past.flatMap((x) => x.cards), ...tb.trick].map((x) => x.card))
  const state = (c: Card) => (gone.has(c) ? 'gone' : tb.hand?.includes(c) ? 'mine' : '')
  const label = (c: Card) => (gone.has(c) ? t('{card}, played', { card: cardTitle(c) }) : tb.hand?.includes(c) ? t('{card}, yours', { card: cardTitle(c) }) : cardTitle(c))
  const minis = (cards: Card[]) => cards.map((c) => <Mini key={c} card={c} className={state(c)} label={label(c)} />)
  const of = (level: string) => (call ? DECK.filter((c) => levelOf(c, call) === level) : [])
  const right = of('rechte')
  return (
    <section className={`wt-ladder ${call ? 'full' : ''}`} aria-label={t('Which cards are strong, best first')}>
      <Rung kind="krit" name={t('Kritische')} why={t('Beat everything, in this order. In every deal.')}>{minis([...KRITISCHE])}</Rung>
      {tb.schlag && !call && <Rung kind="schlag" name={t('Schlag')} why={t('All four of this rank are strong.')}><span className="wt-rank">{rankName(tb.schlag)}</span></Rung>}
      {!tb.schlag && <p className="wt-ladder-hint">{t('Always the strongest. The Schlag and the Farbe come next.')}</p>}
      {call && right.length > 0 && <Rung kind="rechte" name={t('Rechte')} why={t('The {rank} in {suit}: Schlag and trump in one.', { rank: rankName(call.schlag), suit: suitName(call.farbe) })}>{minis(right)}</Rung>}
      {call && <Rung kind="schlag" name={t('Schläge')} why={t('Every other {rank}. Equal: the first one played wins.', { rank: rankName(call.schlag) })}>{minis(of('schlag'))}</Rung>}
      {call && (
        <Rung kind="trump" name={t('Trumps: {suit}', { suit: suitName(call.farbe) })} why={t('Beat every other suit.')}>
          <Suit s={call.farbe} size={19} />
          {ORDER.map((r) => `${call.farbe}${r}` as Card).filter((c) => levelOf(c, call) === 'trump').map((c) => (
            <span key={c} className={`wt-letter ${state(c)}`} role="img" aria-label={label(c)}>{rankShort(rankOf(c))}</span>
          ))}
        </Rung>
      )}
      {call && <p className="wt-rest">{t('Then the suit that was led. Any other card can’t win.')}</p>}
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
function gazeOf(tb: TableView, seat: number, now: number, low: number): Gaze {
  const pos = (s: number) => (s - low + 4) % 4
  const look = lastOf(tb.looks, (l) => l.seat === seat && now < l.until)
  const target = look ? look.at : tb.bid?.by != null && tb.bid.by !== seat ? tb.bid.by : tb.turn !== seat ? tb.turn : null
  if (target === null) return [0, 0.8]
  const [x, y] = SPOT[pos(target)], [a, b] = SPOT[pos(seat)]
  const k = look ? 1.1 : 0.75
  return [Math.sign(x - a) * k, Math.sign(y - b) * k]
}
/** The face somebody pulls right now, as far as I may know. */
function moodOf(tb: TableView, seat: number, now: number): Mood | 'twitch' {
  const sign = lastOf(tb.signs, (s) => s.seat === seat && now < s.until + (s.kind ? 500 : 0))
  if (sign) return sign.kind ?? 'twitch'
  if (tb.result) return tb.result.team === teamOf(seat) ? 'glad' : 'sad'
  return tb.bid?.by === seat ? 'shout' : 'calm'
}
/** What this seat has let on so far, without what has been played since. */
function known(tb: TableView, seat: number): SignKind[] {
  const call = callOf(tb)
  if (!call) return []
  const out = [...tb.past.flatMap((x) => x.cards), ...tb.trick].filter((x) => x.seat === seat).map((x) => levelOf(x.card, call) as string)
  return [...new Set(tb.signs.flatMap((s) => (s.seat === seat && s.kind && s.kind !== 'scratch' ? [s.kind] : [])))].filter((k) => !out.includes(k))
}

function Seat({ tb, seat, pos, now, said, send }: { tb: TableView; seat: number; pos: number; now: number; said: Said | null; send: Screen['send'] }) {
  const c = tb.chairs[seat], low = tb.me ?? 0, foe = tb.me !== null && pos !== 2
  const mood = moodOf(tb, seat, now), twitch = mood === 'twitch'
  const spent = tb.looks.some((l) => l.seat === seat && l.trick === tb.past.length)
  const watching = tb.looks.some((l) => l.seat === seat && l.at === tb.me && now < l.until)
  const watched = tb.looks.some((l) => l.seat === tb.me && l.at === seat && now < l.until)
  const turn = tb.waiting.includes(seat)
  const cls = ['wt-seat', `p${pos}`, turn && 'turn', twitch && 'twitch', watched && 'watched', c.away && 'away'].filter(Boolean).join(' ')
  const inside = (
    <>
      <span className="wt-portrait"><Face face={c.face} mood={twitch ? 'calm' : said?.k === 'bid' && said.seat === seat ? 'shout' : mood} gaze={gazeOf(tb, seat, now, low)} /></span>
      <span className="wt-plate">
        <b>{c.name}</b>
      </span>
      {tb.stage === 'play' && foe && <span className="wt-eyes-left"><EyeIcon open={!spent} /></span>}
    </>
  )
  const tags = known(tb, seat)
  return (
    <div className={cls}>
      {foe && tb.stage === 'play' ? (
        <button className="wt-look" disabled={!tb.mayLook} onClick={() => send({ type: 'look', at: seat })} aria-label={[twitch ? t('{name} is up to something.', { name: c.name }) : `${c.name}.`, t(tb.mayLook ? 'Look at them.' : 'You have already looked this trick.'), t(spent ? 'Has used up their look.' : 'May still look.')].join(' ')}>{inside}</button>
      ) : (
        <div className="wt-look">{inside}</div>
      )}
      {twitch && foe && tb.mayLook && <span className="wt-psst">{t('Look!')}</span>}
      {watching && <span className="wt-psst eyes">{t('looks at you')}</span>}
      <span className="wt-cards" aria-label={t(tb.counts[seat] === 1 ? '{n} card' : '{n} cards', { n: tb.counts[seat] })}>{Array.from({ length: tb.counts[seat] }, (_, i) => <i key={i} />)}</span>
      {(tags.length > 0 || tb.dealer === seat || c.away) && (
        <span className="wt-tags">
          {tb.dealer === seat && <em className="dealer">{t('dealer')}</em>}
          {c.away && <em className="dealer">{t('offline')}</em>}
          {tags.map((k) => <em key={k} className={k === 'maxi' || k === 'belli' || k === 'spitz' ? 'krit' : k === 'trumps' ? 'trump' : k} title={look(SIGN[k].says)}>{look(SIGN[k].chip)}</em>)}
        </span>
      )}
    </div>
  )
}

function Me({ tb, now }: { tb: TableView; now: number }) {
  const me = tb.me!, mood = moodOf(tb, me, now)
  return (
    <span className={`wt-me ${mood !== 'calm' && mood !== 'shout' && !tb.result ? 'big' : ''}`}>
      <Face face={tb.chairs[me].face} mood={mood === 'twitch' ? 'calm' : mood} gaze={gazeOf(tb, me, now, me)} />
      {tb.dealer === me && <em>{t('dealer')}</em>}
    </span>
  )
}

/** News about signs for a moment: caught, seen, or looked in vain. */
function useNote(tb: TableView, now: number): { text: string; tone: string } | null {
  const me = tb.me
  if (me === null || tb.stage !== 'play') return null
  const last = (f: (s: SignView) => boolean) => lastOf(tb.signs, (s) => f(s) && now < s.until + 2200)
  const mine = last((s) => s.seat === me && !!s.caught?.length)
  if (mine) return { text: t(mine.caught!.length > 1 ? '{names} saw that!##several' : '{names} saw that!', { names: everyone(tb, mine.caught!) }), tone: 'bad' }
  const caught = last((s) => teamOf(s.seat) !== teamOf(me) && !!s.kind)
  if (caught) return { text: t('Caught! {name}: “{says}”', { name: at(tb, caught.seat), says: look(SIGN[caught.kind!].says) }), tone: 'good' }
  const partner = last((s) => s.seat === partnerOf(me))
  if (partner) {
    const said = { name: at(tb, partner.seat), says: look(SIGN[partner.kind!].says) }, by = partner.caught ?? []
    if (!by.length) return { text: t('{name}: “{says}”', said), tone: 'good' }
    return { text: t(by.length > 1 ? '{name}: “{says}”. {names} saw it##several' : '{name}: “{says}”. {names} saw it', { ...said, names: everyone(tb, by) }), tone: 'good' }
  }
  const glance = lastOf(tb.looks, (l) => l.seat === me && now < l.until)
  if (glance) return { text: t('You keep an eye on {name}…', { name: at(tb, glance.at) }), tone: '' }
  return null
}

// ---------- the middle of the table ----------

function Middle({ tb, low }: { tb: TableView; low: number }) {
  const call = callOf(tb)
  // Someone leads next: the old trick stays until then, the winner's card on top.
  if (tb.trick.length && call) {
    const best = leading(tb.trick, call)
    const done = tb.trick.length === 4
    return (
      <div className={`wt-trick ${done ? 'done' : ''}`}>
        {tb.trick.map((p) => (
          <div key={p.card} className={`wt-played p${(p.seat - low + 4) % 4} ${p === best ? 'best' : ''}`}>
            {p === best && <Crown />}
            <CardFace card={p.card} />
          </div>
        ))}
        {pressed(tb.trick, tb.past.length, call) && <p className="wt-press">{t('Trumpf oder Kritisch!')}</p>}
        {done && tb.stage === 'play' && <p className="wt-press">{best.seat === tb.me ? t('You take it') : t('{name} takes it', { name: at(tb, best.seat) })}</p>}
      </div>
    )
  }
  if (tb.stage === 'play' && call) {
    const right = `${call.farbe}${call.schlag}` as Card
    return (
      <div className="wt-called" key="called">
        <CardFace card={right} />
        <p>
          {rich('<b>{rank}</b> and <b>{suit}</b>', { rank: rankName(call.schlag), suit: suitName(call.farbe) })}
          <small>{t(isKritisch(right) ? 'That one is a Kritischer anyway, so there is no Rechte.' : 'This is the Rechte. Only the Kritische beat it.')}</small>
        </p>
      </div>
    )
  }
  if (tb.stage === 'done') return null
  return (
    <div className="wt-called waiting">
      <CardBack />
      <p>
        {tb.schlag ? rich('<b>{rank}</b> it is', { rank: rankName(tb.schlag) }) : <b>{t('What is strong?')}</b>}
        <small>{!tb.schlag ? t('First the Schlag, then the Farbe.') : tb.turn === tb.me ? t('Now you name the suit.') : t('Now {name} names the suit.', { name: at(tb, tb.turn) })}</small>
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
function useSaid(tb: TableView): Said | null {
  const last = tb.news.at(-1), id = last ? `${tb.no}/${last.n}` : ''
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
  stay: () => t('We stay!'),
  fold: () => t('Take it.'),
  fresh: () => t('New cards?'),
  yes: () => t('Fine, new cards.'),
  no: () => t('No, we play.'),
}
const Bubble = ({ low, seat, k, v, id }: Said & { tb: TableView; low: number }) => <div key={id} className={`wt-bubble p${(seat - low + 4) % 4}`}>{OUT_LOUD[k](v)}</div>

function Shout({ tb, low, seat, to }: { tb: TableView; low: number; seat: number; to: number }) {
  return (
    <div className={`wt-shout p${(seat - low + 4) % 4} ${teamOf(seat) === low % 2 ? 'us' : 'them'}`} role="alert">
      <svg viewBox="0 0 220 140" preserveAspectRatio="none" aria-hidden><path d="M110 2l14 18 22-14 6 20 28-10-3 21 35-2-16 19 20 14-24 9 16 20-31-2 4 23-29-11-6 24-22-15-14 22-14-22-22 15-6-24-29 11 4-23-31 2 16-20L0 67l20-14L4 34l35 2-3-21 28 10 6-20 22 14z" /></svg>
      <p>
        <small>{at(tb, seat)}:</small>
        <b>{to === 3 ? t('I bid three!') : `${cap(word(to))}!`}</b>
      </p>
    </div>
  )
}

function Outcome({ tb }: { tb: TableView }) {
  const r = tb.result!, mine = (tb.me ?? 0) % 2, us = r.team === mine
  const names = (team: number) => listOf(tb.chairs.filter((_, i) => i % 2 === team).map((c) => c.name), t('Someone'))
  const tricks = [0, 1].map((k) => tb.past.filter((x) => teamOf(x.by) === k).length)
  const why = r.how === 'fold' ? (tb.me === null ? t('{names} folded.', { names: names(1 - r.team) }) : t(us ? 'They folded. Nobody has to know what you had.' : 'You folded.##you two')) : t('{n} tricks to {m}.', { n: tricks[r.team], m: tricks[1 - r.team] })
  return (
    <div className={`wt-outcome ${us ? 'us' : 'them'} ${r.how}`} role="status">
      <h2>{tb.me === null ? t('{names} take it', { names: names(r.team) }) : t(us ? 'We take it' : 'They take it')}</h2>
      <b className="wt-plus">+{r.points}</b>
      <p>{why}</p>
      {tb.shown.map((x) => (
        <div key={x.seat} className="wt-shown">
          <span>{x.seat === tb.me ? t('You had') : t('{name} had', { name: at(tb, x.seat) })}</span>
          {x.cards.map((c) => <CardFace key={c} card={c} />)}
        </div>
      ))}
    </div>
  )
}

// ---------- your side ----------

function Hand({ tb, call, trick, onPlay }: { tb: TableView; call: Call | null; trick: TableView['trick']; onPlay: (c: Card) => void }) {
  const [sent, setSent] = useState<Card | null>(null)
  const my = tb.stage === 'play' && tb.turn === tb.me && !tb.bid
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(null), 1500)
    return () => clearTimeout(timer)
  }, [sent])
  if (!tb.hand) return <ul className="wt-hand closed" aria-label={t('Your cards, still face down')}>{Array.from({ length: tb.counts[tb.me!] }, (_, i) => <li key={i}><CardBack /></li>)}</ul>
  return (
    <ul className={`wt-hand ${my ? 'my' : ''}`} aria-label={t('Your cards')}>
      {tb.hand.map((c) => {
        const level = call && levelOf(c, call), ok = my && tb.legal.includes(c)
        const group = level ? groupOf(level) : isKritisch(c) ? 'krit' : tb.schlag === rankOf(c) ? 'schlag' : 'plain'
        const name = level ? look(LEVEL[level]) : isKritisch(c) ? t('Kritisch') : tb.schlag === rankOf(c) ? t('Schlag') : ''
        const takes = ok && call && trick.length > 0 && beats(c, trick, call)
        return (
          <li key={c} className={`${group} ${my && !ok ? 'off' : ''} ${sent === c ? 'sent' : ''}`} data-c={c}>
            <button disabled={!ok || sent !== null} onClick={() => { setSent(c); onPlay(c) }} aria-label={`${cardTitle(c)}${name && `, ${name}`}${takes ? `, ${t('would take the trick')}` : ''}`}>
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

function Moves({ tb, send, onSign, open }: { tb: TableView; send: Screen['send']; onSign: () => void; open: boolean }) {
  const own = tb.bid && tb.bid.team === teamOf(tb.me!)
  const why = tb.stage !== 'play' || tb.canRaise !== null ? '' : own ? t('your bid is out') : tb.raised === teamOf(tb.me!) ? t('their turn to bid') : tb.bid ? t('wait for your partner') : t('{n} is enough for you to win', { n: tb.stake })
  return (
    <div className="wt-two">
      <button className="btn secondary wt-pull" disabled={!tb.maySign} aria-expanded={open} onClick={onSign}>
        {t(tb.maySign ? 'Pull a face' : 'Face pulled')}
        <small>{t(tb.maySign ? 'for your partner' : 'next one next trick')}</small>
      </button>
      <button className="btn primary wt-raise" disabled={tb.canRaise === null} onClick={() => tb.canRaise !== null && send({ type: 'raise', to: tb.canRaise })}>
        {tb.canRaise ? t('I bid {n}!', { n: word(tb.canRaise) }) : t('No bid now')}
        <small>{tb.canRaise ? t('now it counts {n}', { n: tb.stake }) : why}</small>
      </button>
    </div>
  )
}

function Answer({ tb, now, send }: Pick<Props, 'tb' | 'now' | 'send'>) {
  const bid = tb.bid!, left = Math.max(0, bid.endsAt - now)
  return (
    <div className="wt-answer">
      <div className="wt-fuse" role="timer" aria-label={t('{n} seconds, then you stay', { n: Math.ceil(left / 1000) })}><i style={{ transform: `scaleX(${left / BID_MS})` }} /></div>
      <button className="btn wt-fold" onClick={() => send({ type: 'answer', to: bid.to, yes: false })}>{t('Fold')}<small>{t('they get {n}', { n: tb.stake })}</small></button>
      <button className="btn wt-stay" onClick={() => send({ type: 'answer', to: bid.to, yes: true })}>{t('Stay##in the deal')}<small>{t('for {n}', { n: bid.to })}</small></button>
      {tb.canRaise !== null && <button className="btn primary wt-raise" onClick={() => send({ type: 'raise', to: tb.canRaise! })}>{cap(word(tb.canRaise))}!<small>{t('raise back')}</small></button>}
    </div>
  )
}

function NameSchlag({ tb, send }: Pick<Props, 'tb' | 'send'>) {
  if (tb.asked === 'open')
    return (
      <div className="wt-two">
        <button className="btn secondary" onClick={() => send({ type: 'freshly', yes: false })}>{t('No, we play')}<small>{t('keep these')}</small></button>
        <button className="btn primary" onClick={() => send({ type: 'freshly', yes: true })}>{t('New cards')}<small>{t('five for each of you')}</small></button>
      </div>
    )
  return (
    <>
      <div className="wt-ranks">
        {ORDER.map((r) => {
          const n = tb.hand!.filter((c) => rankOf(c) === r && !isKritisch(c)).length
          return <button key={r} className={`wt-pick n${n}`} onClick={() => send({ type: 'schlag', rank: r })}><b>{rankName(r)}</b><small>{n ? t('you have {n}', { n }) : t('none##of these cards')}</small></button>
        })}
      </div>
      {tb.canAsk && <button className="wt-ask" onClick={() => send({ type: 'fresh' })}>{t('Bad cards? Ask {name} for new ones', { name: at(tb, tb.dealer) })}</button>}
    </>
  )
}
function NameFarbe({ tb, send }: Pick<Props, 'tb' | 'send'>) {
  return (
    <div className="wt-suits">
      {SUIT_LIST.map((s) => {
        const call = { schlag: tb.schlag!, farbe: s }, right = tb.hand!.some((c) => levelOf(c, call) === 'rechte')
        const n = tb.hand!.filter((c) => suitOf(c) === s && levelOf(c, call) === 'trump').length
        return (
          <button key={s} className={`wt-pick n${right ? 2 : n ? 1 : 0}`} onClick={() => send({ type: 'farbe', suit: s })}>
            <Suit s={s} size={30} />
            <b>{suitName(s)}</b>
            <small>{[right && t('the Rechte'), n > 0 && t(n > 1 ? '{n} trumps' : '{n} trump', { n })].filter(Boolean).join(' + ') || t('nothing')}</small>
          </button>
        )
      })}
    </div>
  )
}

function After({ view, tb, now, send }: Props) {
  const ready = tb.ready.includes(view.me), left = Math.max(0, Math.ceil((tb.nextAt - now) / 1000))
  const last = Math.max(...tb.scores) >= view.settings.target
  const others = tb.chairs.filter((c) => c.id && c.id !== view.me && !c.away && !tb.ready.includes(c.id)).map((c) => c.name)
  return (
    <div className="wt-two">
      {!last && tb.counts[tb.me!] > 0 && <button className="btn secondary" disabled={tb.shown.some((x) => x.seat === tb.me)} onClick={() => send({ type: 'show' })}>{t('Show my cards')}<small>{t('if you must')}</small></button>}
      <button className="btn primary" disabled={ready} onClick={() => send({ type: 'next' })}>
        {t(ready ? 'Coming up' : last ? 'And that is the match' : 'Next deal')}
        <small>{ready && others.length ? t('waiting for {names}', { names: others.join(', ') }) : t('goes on in {n}', { n: left })}</small>
      </button>
    </div>
  )
}

/** Your own face eight times over. Says which of them would be a lie. */
function Signs({ tb, onSign, onClose }: { tb: TableView; onSign: (k: SignKind) => void; onClose: () => void }) {
  const call = callOf(tb), face = tb.chairs[tb.me!].face
  const have = (k: SignKind) => {
    if (!call || !tb.hand) return true
    const levels = tb.hand.map((c) => levelOf(c, call))
    if (k === 'scratch') return true
    if (k === 'trumps') return levels.filter((l) => l === 'trump').length > 1
    if (k === 'blank') return levels.every((l) => l === 'plain')
    return levels.includes(k)
  }
  const foes = tb.me === null ? [] : [(tb.me + 1) % 4, (tb.me + 3) % 4].filter((s) => !tb.looks.some((l) => l.seat === s && l.trick === tb.past.length))
  return (
    <>
      <header>
        <h3>{t('A face for {name}', { name: at(tb, partnerOf(tb.me!)) })}</h3>
        <button className="wt-close" onClick={onClose} aria-label={t('Close')}>×</button>
      </header>
      <p>{tb.stage !== 'play' ? t('One face per trick, once Schlag and Farbe are named.') : !tb.maySign ? t('One face per trick. The next one after this one.') : foes.length ? t(foes.length > 1 ? '{names} could still look up this trick.##several' : '{names} could still look up this trick.', { names: everyone(tb, foes) }) : t('Nobody can look any more this trick. Now!')}</p>
      <ul>
        {SIGNS.map((k) => (
          <li key={k}>
            <button className={have(k) ? '' : 'lie'} disabled={!tb.maySign} onClick={() => onSign(k)} aria-label={`${look(SIGN[k].does)}: ${look(SIGN[k].says)}${have(k) ? '' : `. ${t('That would be a lie')}`}`}>
              <Face face={face} mood={k} />
              <b>{cap(look(SIGN[k].chip))}</b>
              <small>{!have(k) ? t('a lie') : k === 'scratch' ? t('says nothing') : look(SIGN[k].does)}</small>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function useNoises(tb: TableView) {
  const played = tb.past.length * 4 + (tb.trick.length % 4), was = useRef(played), over = useRef(tb.stage)
  useEffect(() => {
    if (played > was.current) cardSound()
    was.current = played
    if (tb.stage === 'done' && over.current !== 'done' && tb.result?.team === teamOf(tb.me ?? 0)) winSound()
    over.current = tb.stage
  }, [played, tb.stage, tb.result, tb.me])
}
