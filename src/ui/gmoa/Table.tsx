// Playing: the map, who has what, your goods, and what you can do right now.
import { useEffect, useRef, useState } from 'react'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { type Good, GOODS, type Goods, has, none, type Sign, SIGNS, total } from '../../game/gmoa/board'
import type { GmIntent, GmView, TableView } from '../../game/gmoa/game'
import { type Favour, HONOUR_POINTS, type Page } from '../../game/gmoa/laws'
import {
  affords, type Buy, farmSpots, harvest, type House, HOUSES, houseSpots, kneisslSpots, merit, type Offer, points, price, rate, roadSpots, room, short, snacksFor, votes,
} from '../../game/gmoa/rules'
import { formatClock } from '../hooks'
import { isHost } from '../party/kit'
import { BrotzeitIcon, COLOURS, Farm, FavourIcon, GOOD_NAME, GoodIcon, SIGN_NAME, SignIcon } from './art'
import { LandMap, type Pick } from './LandMap'
import { EXTRA, FAVOUR, HONOUR, HOUSE, LAW, pileText, SAYING, tell, who } from './words'

interface Props {
  view: GmView
  tb: TableView
  now: number
  send: (i: GmIntent) => void
}
type Open = 'trade' | 'favours' | 'house' | 'village' | 'news' | null
type Build = 'road' | 'farm' | 'house' | 'favour'
const LABEL: Record<Build, string> = { road: 'Road', farm: 'Farm', house: 'House', favour: 'Favour' }

const LACKS: Record<Buy, string> = {
  road: 'For a road you still need {goods}.', farm: 'For a farm you still need {goods}.', favour: 'For a favour you still need {goods}.',
  stadl: 'For a barn you still need {goods}.', wirt: 'For a tavern you still need {goods}.', kapelle: 'For a chapel you still need {goods}.',
}
/** For `content/gmoa.ts`. */
export const NAMES = [...Object.values(LABEL), ...Object.values(LACKS)]

export const Pile = ({ goods }: { goods: Partial<Goods> }) => (
  <span className="gm-pile">
    {GOODS.filter((k) => goods[k]).map((k) => (
      <span key={k}>
        {goods[k]! > 1 && goods[k]}
        <GoodIcon good={k} />
      </span>
    ))}
  </span>
)

export function Table({ view, tb, now, send }: Props) {
  const [build, setBuild] = useState<Buy | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [torn, setTorn] = useState<number | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const [hint, setHint] = useState<string | null>(null)
  const { stage, me } = tb, mine = me === tb.turn, main = mine && stage.k === 'main'

  // A new situation: whatever was half chosen is over.
  const at = `${tb.n} ${stage.k} ${stage.k === 'setup' ? `${stage.step} ${stage.farm}` : ''} ${mine}`
  useEffect(() => {
    setBuild(null)
    setChosen(null)
    setTorn(null)
    setHint(null)
  }, [at, Object.keys(tb.roads).length])
  useEffect(() => setOpen((o) => (o === 'news' || o === 'village' ? o : null)), [tb.n])
  const needed = me !== null && tb.waiting.includes(me)
  const first = useRef(true)
  useEffect(() => {
    if (needed && !first.current) navigator.vibrate?.(60)
    first.current = false
  }, [needed && tb.n])

  const pick: Pick | null = !mine || me === null ? null
    : stage.k === 'setup' ? (stage.farm === null ? { kind: 'farm', spots: farmSpots(tb, me) } : { kind: 'road', spots: roadSpots(tb, me) })
    : stage.k === 'path' ? { kind: 'road', spots: roadSpots(tb, me) }
    : stage.k === 'kneissl' ? { kind: 'kneissl', spots: kneisslSpots(tb) }
    : main && build === 'road' ? { kind: 'road', spots: roadSpots(tb, me) }
    : main && build === 'farm' ? { kind: 'farm', spots: farmSpots(tb, me) }
    : main && isHouse(build) ? { kind: 'house', spots: houseSpots(tb, me), house: build }
    : null
  const place = () => {
    if (pick && chosen !== null) send(pick.kind === 'house' ? { type: 'house', at: chosen, house: pick.house! } : { type: pick.kind, at: chosen })
    setBuild(null)
    setChosen(null)
  }

  const missing = (b: Buy) => (tb.hand ? pileText(Object.fromEntries(GOODS.map((k) => [k, Math.max(0, (price(tb, b)[k] ?? 0) - tb.hand![k])])) as Goods) : '')
  const want = (b: Buy) => {
    setHint(null)
    setChosen(null)
    if (build === b) return setBuild(null)
    if (!affords(tb, tb.hand!, b)) return setBuild(null), setHint(t(LACKS[b], { goods: missing(b) }))
    if (b === 'favour') return send({ type: 'buy' })
    const spots = b === 'road' ? roadSpots(tb, me!) : b === 'farm' ? farmSpots(tb, me!) : houseSpots(tb, me!)
    if (!spots.length) return setHint(t(b === 'farm' ? 'No free place on your roads. Farms need two roads between them.' : b === 'road' ? 'No room for another road.' : 'Every farm grows only once, and yours all have.'))
    setBuild(b)
  }
  const can = (b: Build) => main && (b === 'house' ? houseSpots(tb, me!).length > 0 && HOUSES.some((h) => affords(tb, tb.hand!, h)) : affords(tb, tb.hand!, b))

  const slow = tb.waiting.filter((i) => i !== me && tb.seats[i].id)
  const status =
    hint ?? (me === null ? t('{name}’s turn. You are in from the next game.', { name: who(tb, tb.turn) })
    : stage.k === 'setup' ? (mine ? (stage.farm === null ? (stage.step < tb.seats.length ? t('Your first farm: tap a corner. Different goods and different weather are best.') : t('Your second farm. You get one of every good around it.')) : t('And a road from there.')) : t('{name} is looking for a place.', { name: who(tb, tb.turn) }))
    : stage.k === 'spoil' ? (needed ? '' : t('Winter. Their barns are too small: {names}.', { names: stage.left.map((l) => who(tb, l.seat)).join(', ') }))
    : stage.k === 'council' ? ''
    : !mine ? t('{name}’s turn.', { name: who(tb, tb.turn) })
    : stage.k === 'page' ? (tb.open.length > 1 ? t('Your turn. Which page do you tear off?') : t('Your turn. The last page before winter.'))
    : stage.k === 'kneissl' ? t(stage.far ? 'Where does Kneißl go? What he takes is yours.' : 'Where does Kneißl go? He takes from the richest there and gives to the poorest in the village.')
    : stage.k === 'path' ? t('A free road. Where to?')
    : isHouse(build) ? t('Which farm grows?')
    : build ? t('Where to?')
    : tb.help ? t('Many hands: up to {n} goods may be missing.', { n: tb.help })
    : tb.swaps ? t('The horse trader swaps one for one, {n} more times.', { n: tb.swaps })
    : t('Build, trade, or end your turn.'))
  const news = tb.news.at(-1)

  return (
    <div className={`gm-table ${needed ? 'mine' : ''}`}>
      <Players tb={tb} />
      {stage.k !== 'council' && <Village tb={tb} onOpen={() => setOpen('village')} />}
      <div className="gm-land">
        <LandMap tb={tb} pick={pick} chosen={chosen} onChoose={setChosen} weather={torn !== null && stage.k === 'page' ? tb.open[torn]?.sign : null} />
        {tb.page && <span className="gm-today" key={tb.n} role="img" aria-label={t('Today: {sign}', { sign: t(SIGN_NAME[tb.page.sign]) })}><SignIcon sign={tb.page.sign} /></span>}
        {tb.endsAt !== null && <span className={`gm-clock ${tb.endsAt - now < 15_000 ? 'soon' : ''}`} role="timer">{formatClock(Math.max(0, tb.endsAt - now))}</span>}
      </div>
      <div className="gm-desk">
        <button className="gm-news" onClick={() => setOpen('news')} aria-label={t('What happened so far')}>{news ? tell(tb, news) : t('Everybody looks for a good place.')}</button>
        <Offers tb={tb} send={send} />
        {status && <p className="gm-status" role="status">{status}</p>}
        {needed && stage.k === 'spoil' && <Spoil tb={tb} n={stage.left.find((l) => l.seat === me)!.n} send={send} />}
        {stage.k === 'council' && <Council key={tb.years} tb={tb} send={send} />}
        {mine && stage.k === 'page' && <Pages tb={tb} torn={torn} choose={setTorn} send={send} />}
        {tb.hand && <Hand tb={tb} send={send} />}
        {pick && chosen !== null ? (
          <div className="gm-row">
            <button className="btn primary" onClick={place}>{pick.kind === 'kneissl' ? t('Off you go, Kneißl') : t('Build it here')}</button>
            <button className="btn ghost small" onClick={() => (setChosen(null), setBuild(null))}>{t('Not there')}</button>
          </div>
        ) : tb.hand && (stage.k === 'main' || (stage.k === 'page' && !mine)) && (
          <>
            <div className="gm-build">
              {(Object.keys(LABEL) as Build[]).map((b) => (
                <button key={b} aria-pressed={b === 'house' ? isHouse(build) : build === b} aria-label={t(LABEL[b])} className={can(b) ? 'can' : ''} disabled={!main} onClick={() => (b === 'house' ? setOpen('house') : want(b))}>
                  <b>{t(LABEL[b])}</b>
                  {b === 'house' ? <Houses /> : <Pile goods={price(tb, b)} />}
                </button>
              ))}
            </div>
            <div className="gm-row">
              <button className="btn secondary small" disabled={stage.k !== 'main'} onClick={() => setOpen('trade')}>{t('Trade')}</button>
              <button className="btn secondary small" disabled={!tb.favours.length} onClick={() => setOpen('favours')}>{t('Favours ({n})', { n: tb.favours.length })}</button>
              {main && <button className="btn primary small" onClick={() => send({ type: 'end' })}>{t('End turn')}</button>}
            </div>
          </>
        )}
        {isHost(view) && slow.length > 0 && (
          <button className="link gm-skip" onClick={() => send({ type: 'skip' })}>{t('Let the computer play for {names}', { names: listOf(slow.map((i) => tb.seats[i].name)) })}</button>
        )}
      </div>
      {open === 'trade' && tb.hand && <Trade tb={tb} send={send} close={() => setOpen(null)} />}
      {open === 'favours' && <Favours tb={tb} send={send} close={() => setOpen(null)} />}
      {open === 'house' && <PickHouse tb={tb} pick={(h) => (setOpen(null), want(h))} close={() => setOpen(null)} />}
      {open === 'village' && <VillageSheet tb={tb} close={() => setOpen(null)} />}
      {open === 'news' && (
        <Sheet title={t('What happened')} close={() => setOpen(null)}>
          <ol className="gm-log">{[...tb.news].reverse().map((n) => <li key={n.id}>{tell(tb, n)}</li>)}</ol>
        </Sheet>
      )}
    </div>
  )
}

const isHouse = (b: Buy | null): b is House => HOUSES.includes(b as House)

function Sheet({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet gm-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
        <button className="btn ghost small" onClick={close}>{t('Close')}</button>
      </div>
    </div>
  )
}

function Players({ tb }: { tb: TableView }) {
  const last = [...tb.news].reverse().find((n) => n.k === 'page'), fresh = (i: number) => (tb.stage.k === 'main' && last?.got && total(last.got[i]) > 0 ? last.got[i] : null)
  return (
    <ul className={`gm-players ${tb.seats.length > 4 ? 'many' : ''}`}>
      {tb.seats.map((s, i) => (
        <li key={i} className={`${i === tb.turn ? 'turn' : ''} ${s.away ? 'away' : ''}`} style={{ borderColor: COLOURS[i] }} aria-current={i === tb.turn}>
          <svg viewBox="-20 -20 40 36" aria-hidden><Farm colour={COLOURS[i]} house={null} /></svg>
          <span className="gm-who">
            <b>{who(tb, i)}</b>
            <span>
              {t(s.size === 1 ? '{n} good' : '{n} goods', { n: s.size })}{s.favours > 0 && <i className="gm-owed" role="img" aria-label={t(s.favours > 1 ? '{n} favours' : '{n} favour', { n: s.favours })}><FavourIcon />{s.favours > 1 && s.favours}</i>}
            </span>
          </span>
          <span className="gm-points" aria-label={t('{n} points', { n: s.points })}>{s.points}</span>
          {fresh(i) && <span className="gm-extra"><span className="gm-got">+<Pile goods={fresh(i)!} /></span></span>}
        </li>
      ))}
    </ul>
  )
}

const Houses = () => (
  <span className="gm-houses">
    {HOUSES.map((h) => <svg key={h} viewBox="-26 -32 58 50" aria-hidden><Farm colour="#d8a24a" house={h} /></svg>)}
  </span>
)
const Dot = ({ seat }: { seat: number | null }) => <i className={`gm-dot ${seat === null ? 'free' : ''}`} style={seat === null ? undefined : { background: COLOURS[seat] }} />

/** What this evening is about: the honours, the law, and how long until winter. */
function Village({ tb, onOpen }: { tb: TableView; onOpen: () => void }) {
  return (
    <button className="gm-village" onClick={onOpen} aria-label={t('Honours and law')}>
      {tb.honours.map((h) => <span key={h.kind}><Dot seat={h.seat} />{t(HONOUR[h.kind].name)}</span>)}
      {tb.law && <span className="law">§ {t(LAW[tb.law].name)}</span>}
      {tb.left > 0 && <span className="left">{t(tb.left === 1 ? '{n} page until winter' : '{n} pages until winter', { n: tb.left })}</span>}
    </button>
  )
}
function VillageSheet({ tb, close }: { tb: TableView; close: () => void }) {
  return (
    <Sheet title={t('Honours and law')} close={close}>
      <p>{t('Each honour is worth {n} points for as long as nobody overtakes.', { n: HONOUR_POINTS })}</p>
      <ul className="gm-cards">
        {tb.honours.map((h) => (
          <li key={h.kind}>
            <b>{t(HONOUR[h.kind].name)}</b>
            <p>{t(HONOUR[h.kind].text)}</p>
            <p className="gm-race">{tb.seats.map((s, i) => <span key={i} className={h.seat === i ? 'has' : ''}><Dot seat={i} />{who(tb, i)} <b>{merit(tb, i, h.kind)}</b></span>)}</p>
          </li>
        ))}
        <li className="law">
          <b>{tb.law ? t(LAW[tb.law].name) : t('No law yet')}</b>
          <p>{tb.law ? t(LAW[tb.law].text) : t('After the last page of the year the council votes on the first one.')}</p>
        </li>
      </ul>
    </Sheet>
  )
}

/** The two pages on the wall. A first tap shows on the map what would bear. */
function Pages({ tb, torn, choose, send }: { tb: TableView; torn: number | null; choose: (i: number) => void; send: Props['send'] }) {
  const card = (p: Page, i: number) => {
    const got = harvest(tb, p.sign)[tb.me!]
    return (
      <button key={`${p.sign}${p.say}`} className={torn === i ? 'on' : ''} aria-pressed={torn === i} onClick={() => choose(i)}>
        <span className="gm-page-top"><SignIcon sign={p.sign} /><b>{t(SIGN_NAME[p.sign])}</b></span>
        <em>{t(SAYING[p.sign][p.say])}</em>
        {p.extra && <span className={`gm-page-extra ${p.extra}`}>{t(EXTRA[p.extra])}</span>}
        <span className="gm-page-got">{total(got) ? <>+<Pile goods={got} /></> : <>+<BrotzeitIcon /></>}</span>
      </button>
    )
  }
  return (
    <>
      <div className="gm-pages">{tb.open.map(card)}</div>
      {/* Always there, so the map doesn't jump when a page is chosen. */}
      <button className="btn primary small" disabled={torn === null || !tb.open[torn]} onClick={() => torn !== null && send({ type: 'page', i: torn })}>{t('Tear it off')}</button>
    </>
  )
}

function Council({ tb, send }: { tb: TableView; send: Props['send'] }) {
  const [law, setLaw] = useState<0 | 1 | null>(null), [treats, setTreats] = useState(0)
  const { stage, me } = tb
  if (stage.k !== 'council') return null
  const mine = me === null ? null : stage.votes[me], most = me === null ? 0 : tb.seats[me].snacks, slow = tb.waiting.filter((i) => i !== me)
  return (
    <div className="gm-council">
      <p className="gm-status">{t('Winter. The Gmoa votes: which law holds for the next year?')}</p>
      <div className="gm-laws" role="radiogroup" aria-label={t('Which law?')}>
        {stage.laws.map((l, i) => (
          <button key={l} role="radio" aria-checked={(mine ? mine.law : law) === i} disabled={!!mine || me === null} onClick={() => setLaw(i as 0 | 1)}>
            <b>{t(LAW[l].name)}</b>
            <span>{t(LAW[l].text)}</span>
          </button>
        ))}
      </div>
      {me !== null && !mine && (
        <>
          <div className="gm-treats">
            <span><BrotzeitIcon /> {t(most ? 'Hand round Brotzeiten? Each brings one more vote.' : 'No Brotzeiten to hand round.')}</span>
            {most > 0 && (
              <span className="gm-step">
                <button aria-label={t('One Brotzeit less')} disabled={!treats} onClick={() => setTreats(treats - 1)}>−</button>
                <b>{treats}</b>
                <button aria-label={t('One Brotzeit more')} disabled={treats >= most} onClick={() => setTreats(treats + 1)}>+</button>
              </span>
            )}
          </div>
          <button className="btn primary" disabled={law === null} onClick={() => law !== null && send({ type: 'vote', law, treats })}>{t(votes(tb, me, treats) === 1 ? 'Raise your hand ({n} vote)' : 'Raise your hand ({n} votes)', { n: votes(tb, me, treats) })}</button>
        </>
      )}
      {(mine || me === null) && slow.length > 0 && <p className="gm-news">{t('Still thinking: {names}', { names: listOf(slow.map((i) => tb.seats[i].name)) })}</p>}
    </div>
  )
}

function PickHouse({ tb, pick, close }: { tb: TableView; pick: (h: House) => void; close: () => void }) {
  return (
    <Sheet title={t('What does a farm grow into?')} close={close}>
      <ul className="gm-cards">
        {HOUSES.map((h) => {
          const lack = short(tb.hand!, price(tb, h)) - tb.help
          return (
            <li key={h}>
              <span className="gm-house-top">
                <svg viewBox="-26 -32 58 50" aria-hidden><Farm colour={COLOURS[tb.me!]} house={h} /></svg>
                <b>{t(HOUSE[h].name)}</b>
                <Pile goods={price(tb, h)} />
              </span>
              <p>{t(HOUSE[h].text)}</p>
              <button className="btn small primary" disabled={lack > 0} onClick={() => pick(h)}>{lack > 0 ? t(lack === 1 ? '{n} good missing' : '{n} goods missing', { n: lack }) : t('Choose a farm')}</button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

function Hand({ tb, send }: { tb: TableView; send: Props['send'] }) {
  const [asking, ask] = useState(false)
  const size = total(tb.hand!), snacks = tb.seats[tb.me!].snacks, need = snacksFor(tb), keeps = room(tb, tb.me!), ready = snacks >= need && tb.turn === tb.me && tb.stage.k === 'main'
  return (
    <>
      <div className={`gm-hand ${size > keeps ? 'many' : ''}`}>
        {GOODS.map((k) => (
          <span key={k} className={tb.hand![k] ? '' : 'none'}>
            <GoodIcon good={k} />
            <b key={tb.hand![k]}>{tb.hand![k]}</b>
          </span>
        ))}
        <button disabled={!ready} aria-label={t(ready ? '{n} Brotzeiten: swap {need} for any good' : snacks === 1 ? '{n} Brotzeiten##one' : '{n} Brotzeiten', { n: snacks, need })} onClick={() => ask(!asking)}>
          <BrotzeitIcon />
          <b>{snacks}/{need}</b>
        </button>
      </div>
      {asking && ready && (
        <div className="gm-row gm-ask">
          <span>{t('{n} Brotzeiten for one good', { n: need })}</span>
          {GOODS.map((k) => <button key={k} className="gm-pickgood" aria-label={t('Take {good}', { good: t(GOOD_NAME[k]) })} onClick={() => (ask(false), send({ type: 'snack', want: k }))}><GoodIcon good={k} /></button>)}
        </div>
      )}
      {size > keeps && tb.stage.k !== 'spoil' && tb.left < 5 && <p className="gm-warn">{t('Only {n} goods keep over the winter.', { n: keeps })}</p>}
    </>
  )
}

/** Tap goods into a pile, tap the pile to take them out again. */
function Chooser({ label, goods, max, set }: { label: string; goods: Goods; max: (k: Good) => number; set: (g: Goods) => void }) {
  return (
    <div className="gm-choose" role="group" aria-label={label}>
      <p>{label}</p>
      {GOODS.map((k) => (
        <span key={k}>
          <button aria-label={t('{pile}: more {good}', { pile: label, good: t(GOOD_NAME[k]) })} disabled={goods[k] >= max(k)} onClick={() => set({ ...goods, [k]: goods[k] + 1 })}>
            <GoodIcon good={k} />
            <b>{goods[k] || ''}</b>
          </button>
          <button className="less" aria-label={t('{pile}: less {good}', { pile: label, good: t(GOOD_NAME[k]) })} disabled={!goods[k]} onClick={() => set({ ...goods, [k]: goods[k] - 1 })}>−</button>
        </span>
      ))}
    </div>
  )
}

function Trade({ tb, send, close }: { tb: TableView; send: Props['send']; close: () => void }) {
  const [give, setGive] = useState(none), [want, setWant] = useState(none)
  const mine = tb.turn === tb.me
  const g = GOODS.filter((k) => give[k]), w = GOODS.filter((k) => want[k])
  const bank = mine && g.length === 1 && w.length === 1 && total(want) === 1 && g[0] !== w[0] && give[g[0]] === rate(tb, tb.me!, g[0])
  const offered = GOODS.map((k) => [k, rate(tb, tb.me!, k)] as const).filter(([, n]) => n)
  const both = GOODS.some((k) => give[k] && want[k])
  return (
    <Sheet title={mine ? t('Trade') : t('An offer for {name}', { name: tb.seats[tb.turn].name })} close={close}>
      <Chooser label={t('You give')} goods={give} max={(k) => tb.hand![k]} set={setGive} />
      <Chooser label={t('You get')} goods={want} max={() => 4} set={setWant} />
      {both && <p>{t('The same good on both sides is no trade.')}</p>}
      <button className="btn primary" disabled={!g.length || !w.length || both} onClick={() => (send({ type: 'offer', give, want }), close())}>
        {mine ? t('Ask the others') : t('Offer it to {name}', { name: tb.seats[tb.turn].name })}
      </button>
      {mine && (
        <>
          <button className="btn secondary" disabled={!bank} onClick={() => (send({ type: 'bank', give: g[0], want: w[0] }), setGive(none()), setWant(none()))}>{t('Swap at the market')}</button>
          <p className="gm-rates">
            {offered.length ? rich('The market takes {goods} for one of anything.', { goods: offered.map(([k, n]) => <span key={k}>{n}<GoodIcon good={k} /></span>) }) : t('The market is closed this year.')}
          </p>
        </>
      )}
    </Sheet>
  )
}

function Offers({ tb, send }: { tb: TableView; send: Props['send'] }) {
  if (tb.me === null || tb.stage.k !== 'main') return null
  const me = tb.me, mine = tb.turn === me
  const line = (o: Offer) => {
    if (o.from === me) {
      const open = mine ? tb.seats.map((_, i) => i).filter((i) => i !== me && !o.yes.includes(i) && !o.no.includes(i)) : []
      return (
        <li key={o.id} className="own">
          <span>{rich('Your offer: {give} for {want}', { give: <Pile goods={o.give} />, want: <Pile goods={o.want} /> })}</span>
          <span className="gm-row">
            {mine && o.yes.map((i) => <button key={i} className="btn small primary" onClick={() => send({ type: 'deal', id: o.id, seat: i })}>{t('Deal with {name}', { name: tb.seats[i].name })}</button>)}
            {mine && !o.yes.length && <em>{t(open.length ? 'They are thinking…' : 'Nobody wants that.')}</em>}
            {!mine && <em>{o.no.length ? t('No, thanks.') : t('{name} is thinking…', { name: tb.seats[tb.turn].name })}</em>}
            <button className="link" onClick={() => send({ type: 'unoffer' })}>{t('Take it back')}</button>
          </span>
        </li>
      )
    }
    if (!mine && o.from !== tb.turn) return null
    const can = has(tb.hand!, o.want), yes = o.yes.includes(me), no = o.no.includes(me)
    if (no) return null
    return (
      <li key={o.id}>
        <span>{rich('{name} gives {give} for {want}', { name: tb.seats[o.from].name, give: <Pile goods={o.give} />, want: <Pile goods={o.want} /> })}</span>
        <span className="gm-row">
          {yes ? <em>{t('You said yes.')}</em> : <button className="btn small primary" disabled={!can} onClick={() => send({ type: 'answer', id: o.id, yes: true })}>{t(can ? 'Yes' : 'You don’t have that')}</button>}
          <button className="btn small secondary" onClick={() => send({ type: 'answer', id: o.id, yes: false })}>{t('No')}</button>
        </span>
      </li>
    )
  }
  const lines = tb.offers.map(line).filter(Boolean)
  return lines.length > 0 && <ul className="gm-offers" aria-live="polite">{lines}</ul>
}

function Spoil({ tb, n, send }: { tb: TableView; n: number; send: Props['send'] }) {
  const [goods, set] = useState(none), left = n - total(goods)
  return (
    <div className="gm-drop">
      <p className="gm-status">{t('Winter, and your barn is full. Choose {n} goods that won’t keep.', { n })}</p>
      <Chooser label={t('Give up')} goods={goods} max={(k) => (left ? tb.hand![k] : 0)} set={set} />
      <button className="btn primary" disabled={left > 0} onClick={() => send({ type: 'spoil', goods })}>{left > 0 ? t('{n} more', { n: left }) : t('Away with it')}</button>
    </div>
  )
}

function Favours({ tb, send, close }: { tb: TableView; send: Props['send']; close: () => void }) {
  const [asks, setAsks] = useState(false)
  const me = tb.me!, turn = tb.turn === me && tb.stage.k === 'main'
  const go = (favour: Favour, sign?: Sign) => (send({ type: 'favour', favour, sign }), close())
  /** Some would do nothing right now. */
  const useless = (f: Favour) =>
    f === 'kneissl' ? tb.law === 'america' : f === 'path' ? !roadSpots(tb, me).length : f === 'collect' && !tb.seats.some((s, i) => i !== me && s.size && points(tb, i) >= points(tb, me))
  return (
    <Sheet title={t('Your favours')} close={close}>
      <ul className="gm-cards">
        {tb.favours.map((c, i) => {
          const fresh = c.turn >= tb.n, ok = turn && !tb.played && !fresh && !useless(c.kind)
          return (
            <li key={i}>
              <b>{t(FAVOUR[c.kind].name)}</b>
              <p>{t(FAVOUR[c.kind].text)}</p>
              <button className="btn small primary" disabled={!ok} onClick={() => (c.kind === 'frog' ? setAsks(true) : go(c.kind))}>
                {t(fresh && tb.turn === me ? 'From your next turn' : tb.played && turn ? 'One favour per turn' : turn && useless(c.kind) ? 'No use right now' : 'Call it in')}
              </button>
              {asks && c.kind === 'frog' && tb.favours.findIndex((x) => x.kind === 'frog') === i && (
                <div className="gm-row gm-ask">
                  {SIGNS.map((k) => {
                    const got = harvest(tb, k, me)[me]
                    return <button key={k} className="gm-pickgood wide" disabled={!total(got)} aria-label={t('{sign}: {goods}', { sign: t(SIGN_NAME[k]), goods: pileText(got) })} onClick={() => go('frog', k)}><SignIcon sign={k} /><Pile goods={got} /></button>
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
