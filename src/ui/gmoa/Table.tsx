// Playing: the map, who has what, your goods, and what you can do right now.
import { useEffect, useRef, useState } from 'react'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { type Good, GOODS, type Goods, has, none, total } from '../../game/gmoa/board'
import type { GmIntent, GmView, TableView } from '../../game/gmoa/game'
import { type Buy, type Card, COST, farmSpots, HAND_LIMIT, marketSpots, type Offer, rate, roadLength, roadSpots, SNACKS } from '../../game/gmoa/rules'
import { formatClock } from '../hooks'
import { isHost } from '../party/kit'
import { BrotzeitIcon, COLOURS, Farm, GOOD_NAME, GoodIcon, Maibaum } from './art'
import { LandMap, type Pick } from './LandMap'
import { CARD, pileText, tell, who } from './words'

interface Props {
  view: GmView
  tb: TableView
  now: number
  send: (i: GmIntent) => void
}
type Open = 'trade' | 'cards' | 'news' | null
const LABEL: Record<Buy, string> = { road: 'Road', farm: 'Farm', market: 'Market', card: 'Card' }

const LACKS: Record<Buy, string> = {
  road: 'For a road you still need {goods}.', farm: 'For a farm you still need {goods}.',
  market: 'For a market you still need {goods}.', card: 'For a card you still need {goods}.',
}
/** For `content/gmoa.ts`. */
export const NAMES = [...Object.values(LABEL), ...Object.values(LACKS)]

const Pile = ({ goods }: { goods: Partial<Goods> }) => (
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
  const [open, setOpen] = useState<Open>(null)
  const [hint, setHint] = useState<string | null>(null)
  const { stage, me } = tb, mine = me === tb.turn, main = mine && stage.k === 'main'

  // A new situation: whatever was half chosen is over.
  const at = `${tb.n} ${stage.k} ${stage.k === 'setup' ? `${stage.step} ${stage.farm}` : ''} ${mine}`
  useEffect(() => {
    setBuild(null)
    setChosen(null)
    setHint(null)
  }, [at, Object.keys(tb.roads).length])
  useEffect(() => setOpen((o) => (o === 'news' ? o : null)), [tb.n])
  const needed = me !== null && tb.waiting.includes(me)
  const first = useRef(true)
  useEffect(() => {
    if (needed && !first.current) navigator.vibrate?.(60)
    first.current = false
  }, [needed && tb.n])

  const pick: Pick | null = !mine || me === null ? null
    : stage.k === 'setup' ? (stage.farm === null ? { kind: 'farm', spots: farmSpots(tb, me) } : { kind: 'road', spots: roadSpots(tb, me) })
    : stage.k === 'free' ? { kind: 'road', spots: roadSpots(tb, me) }
    : stage.k === 'robber' ? { kind: 'robber', spots: tb.land.hexes.map((_, i) => i).filter((i) => i !== tb.robber) }
    : main && build === 'road' ? { kind: 'road', spots: roadSpots(tb, me) }
    : main && build === 'farm' ? { kind: 'farm', spots: farmSpots(tb, me) }
    : main && build === 'market' ? { kind: 'market', spots: marketSpots(tb, me) }
    : null
  const place = () => {
    if (pick && chosen !== null) send({ type: pick.kind, at: chosen })
    setBuild(null)
    setChosen(null)
  }

  const missing = (b: Buy) => (tb.hand ? pileText(Object.fromEntries(GOODS.map((k) => [k, Math.max(0, ((COST[b] as Partial<Goods>)[k] ?? 0) - tb.hand![k])])) as Goods) : '')
  const want = (b: Buy) => {
    setHint(null)
    setChosen(null)
    if (build === b) return setBuild(null)
    if (!has(tb.hand!, COST[b])) return setBuild(null), setHint(t(LACKS[b], { goods: missing(b) }))
    if (b === 'card') return tb.deck ? send({ type: 'buy' }) : setHint(t('There are no cards left.'))
    const spots = b === 'road' ? roadSpots(tb, me!) : b === 'farm' ? farmSpots(tb, me!) : marketSpots(tb, me!)
    if (!spots.length) return setHint(t(b === 'farm' ? 'No free place on your roads. Farms need two roads between them.' : b === 'market' ? 'A market grows out of a farm, and you have none left.' : 'No room for another road.'))
    setBuild(b)
  }

  const slow = tb.waiting.filter((i) => i !== me && tb.seats[i].id)
  const status =
    hint ?? (me === null ? t('{name}’s turn. You are in from the next game.', { name: who(tb, tb.turn) })
    : stage.k === 'setup' ? (mine ? (stage.farm === null ? (stage.step < tb.seats.length ? t('Your first farm: tap a corner. High pips and different goods are best.') : t('Your second farm. You get one of every good around it.')) : t('And a road from there.')) : t('{name} is looking for a place.', { name: who(tb, tb.turn) }))
    : stage.k === 'drop' ? (needed ? '' : t('Kneißl is robbing {names}.', { names: stage.left.map((l) => who(tb, l.seat)).join(', ') }))
    : !mine ? t('{name}’s turn.', { name: who(tb, tb.turn) })
    : stage.k === 'roll' ? t('Your turn. Roll the dice!')
    : stage.k === 'robber' ? t('Where does Kneißl go? Nobody harvests there, and you rob a neighbour.')
    : stage.k === 'steal' ? t('Whom do you rob?')
    : stage.k === 'free' ? t('Free roads: {n} left.', { n: stage.left })
    : build === 'market' ? t('Which farm grows into a market town?')
    : build ? t('Where to?')
    : t('Build, trade, or end your turn.'))
  const news = tb.news.at(-1)

  return (
    <div className={`gm-table ${needed ? 'mine' : ''}`}>
      <Players tb={tb} />
      <div className="gm-land">
        <LandMap tb={tb} pick={pick} chosen={chosen} onChoose={setChosen} />
        {tb.dice && stage.k !== 'setup' && <Dice key={`${tb.n} ${stage.k === 'roll'}`} dice={tb.dice} old={stage.k === 'roll'} />}
        {tb.endsAt !== null && <span className={`gm-clock ${tb.endsAt - now < 15_000 ? 'soon' : ''}`} role="timer">{formatClock(Math.max(0, tb.endsAt - now))}</span>}
      </div>
      <div className="gm-desk">
        <button className="gm-news" onClick={() => setOpen('news')} aria-label={t('What happened so far')}>{news ? tell(tb, news) : t('Everybody looks for a good place.')}</button>
        <Offers tb={tb} send={send} />
        {status && <p className="gm-status" role="status">{status}</p>}
        {stage.k === 'steal' && mine && (
          <div className="gm-row">
            {stage.from.map((i) => (
              <button key={i} className="btn small primary" onClick={() => send({ type: 'steal', seat: i })}>{tb.seats[i].name} ({tb.seats[i].size})</button>
            ))}
          </div>
        )}
        {needed && stage.k === 'drop' && <Drop tb={tb} n={stage.left.find((l) => l.seat === me)!.n} send={send} />}
        {tb.hand && <Hand tb={tb} send={send} />}
        {pick && chosen !== null ? (
          <div className="gm-row">
            <button className="btn primary" onClick={place}>{pick.kind === 'robber' ? t('Off you go, Kneißl') : t('Build it here')}</button>
            <button className="btn ghost small" onClick={() => (setChosen(null), setBuild(null))}>{t('Not there')}</button>
          </div>
        ) : mine && stage.k === 'roll' ? (
          <div className="gm-row">
            <button className="btn primary" onClick={() => send({ type: 'roll' })}>{t('Roll the dice')}</button>
            <button className="btn secondary small" disabled={!tb.cards.length} onClick={() => setOpen('cards')}>{t('Cards ({n})', { n: tb.cards.length })}</button>
          </div>
        ) : tb.hand && (stage.k === 'main' || (stage.k === 'roll' && !mine)) && (
          <>
            <div className="gm-build">
              {(Object.keys(COST) as Buy[]).map((b) => (
                <button key={b} aria-pressed={build === b} aria-label={t(LABEL[b])} className={main && has(tb.hand!, COST[b]) ? 'can' : ''} disabled={!main} onClick={() => want(b)}>
                  <b>{t(LABEL[b])}</b>
                  <Pile goods={COST[b]} />
                </button>
              ))}
            </div>
            <div className="gm-row">
              <button className="btn secondary small" disabled={stage.k !== 'main'} onClick={() => setOpen('trade')}>{t('Trade')}</button>
              <button className="btn secondary small" disabled={!tb.cards.length} onClick={() => setOpen('cards')}>{t('Cards ({n})', { n: tb.cards.length })}</button>
              {main && <button className="btn primary small" onClick={() => send({ type: 'end' })}>{t('End turn')}</button>}
            </div>
          </>
        )}
        {isHost(view) && slow.length > 0 && (
          <button className="link gm-skip" onClick={() => send({ type: 'skip' })}>{t('Let the computer play for {names}', { names: listOf(slow.map((i) => tb.seats[i].name)) })}</button>
        )}
      </div>
      {open === 'trade' && tb.hand && <Trade tb={tb} send={send} close={() => setOpen(null)} />}
      {open === 'cards' && <Cards tb={tb} send={send} close={() => setOpen(null)} />}
      {open === 'news' && (
        <Sheet title={t('What happened')} close={() => setOpen(null)}>
          <ol className="gm-log">{[...tb.news].reverse().map((n) => <li key={n.id}>{tell(tb, n)}</li>)}</ol>
        </Sheet>
      )}
    </div>
  )
}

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
  const last = [...tb.news].reverse().find((n) => n.k === 'roll')
  return (
    <ul className="gm-players">
      {tb.seats.map((s, i) => (
        <li key={i} className={`${i === tb.turn ? 'turn' : ''} ${s.away ? 'away' : ''}`} style={{ borderColor: COLOURS[i] }} aria-current={i === tb.turn}>
          <svg viewBox="-20 -20 40 36" aria-hidden><Farm colour={COLOURS[i]} market={false} /></svg>
          <span className="gm-who">
            <b>{who(tb, i)}</b>
            <span>
              {t(s.size === 1 ? '{n} good' : '{n} goods', { n: s.size })}{s.cards > 0 && `, ${t(s.cards > 1 ? '{n} cards' : '{n} card', { n: s.cards })}`}
            </span>
          </span>
          <span className="gm-points" aria-label={t('{n} points', { n: i === tb.me ? tb.mine : s.points })}>{i === tb.me ? tb.mine : s.points}</span>
          {(tb.maibaum === i || tb.longest === i || (tb.stage.k === 'main' && last?.got && total(last.got[i]) > 0)) && (
            <span className="gm-extra">
              {tb.maibaum === i && <svg viewBox="-12 -64 24 68" role="img" aria-label={t('has the Maibaum')}><Maibaum /></svg>}
              {tb.longest === i && <em>{t('Road {n}', { n: roadLength(tb, i) })}</em>}
              {tb.stage.k === 'main' && last?.got && total(last.got[i]) > 0 && <span className="gm-got">+<Pile goods={last.got[i]} /></span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
}
const Dice = ({ dice, old }: { dice: [number, number]; old: boolean }) => (
  <span className={`gm-dice ${old ? 'old' : ''}`} role="img" aria-label={t('Dice: {a} and {b}', { a: dice[0], b: dice[1] })}>
    {dice.map((d, i) => (
      <svg key={i} viewBox="-20 -20 40 40">
        <rect x="-18" y="-18" width="36" height="36" rx="7" fill="#fdf3d9" stroke="#2a2018" strokeWidth="2.500" />
        {PIPS[d].map(([x, y]) => <circle key={`${x}${y}`} cx={x * 9.5} cy={y * 9.5} r="3.600" fill="#a63a2c" />)}
      </svg>
    ))}
  </span>
)

function Hand({ tb, send }: { tb: TableView; send: Props['send'] }) {
  const [asking, ask] = useState(false)
  const size = total(tb.hand!), ready = tb.snacks >= SNACKS && tb.turn === tb.me && tb.stage.k === 'main'
  return (
    <>
      <div className={`gm-hand ${size > HAND_LIMIT ? 'many' : ''}`}>
        {GOODS.map((k) => (
          <span key={k} className={tb.hand![k] ? '' : 'none'}>
            <GoodIcon good={k} />
            <b key={tb.hand![k]}>{tb.hand![k]}</b>
          </span>
        ))}
        <button disabled={!ready} aria-label={t(ready ? '{n} Brotzeiten: swap three for any good' : tb.snacks === 1 ? '{n} Brotzeiten##one' : '{n} Brotzeiten', { n: tb.snacks })} onClick={() => ask(!asking)}>
          <BrotzeitIcon />
          <b>{tb.snacks}/{SNACKS}</b>
        </button>
      </div>
      {asking && ready && (
        <div className="gm-row gm-ask">
          <span>{t('Three Brotzeiten for one')}</span>
          {GOODS.map((k) => <button key={k} className="gm-pickgood" aria-label={t('Take {good}', { good: t(GOOD_NAME[k]) })} onClick={() => (ask(false), send({ type: 'snack', want: k }))}><GoodIcon good={k} /></button>)}
        </div>
      )}
      {size > HAND_LIMIT && tb.stage.k !== 'drop' && <p className="gm-warn">{t('More than {n} goods: on a 7, Kneißl takes half.', { n: HAND_LIMIT })}</p>}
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
            {rich('The market takes {goods} for one of anything.', { goods: GOODS.map((k) => <span key={k}>{rate(tb, tb.me!, k)}<GoodIcon good={k} /></span>) })}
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

function Drop({ tb, n, send }: { tb: TableView; n: number; send: Props['send'] }) {
  const [goods, set] = useState(none), left = n - total(goods)
  return (
    <div className="gm-drop">
      <p className="gm-status">{t('Kneißl takes half of what you have. Choose {n} goods to give up.', { n })}</p>
      <Chooser label={t('Give up')} goods={goods} max={(k) => (left ? tb.hand![k] : 0)} set={set} />
      <button className="btn primary" disabled={left > 0} onClick={() => send({ type: 'drop', goods })}>{left > 0 ? t('{n} more', { n: left }) : t('Take it, then')}</button>
    </div>
  )
}

function Cards({ tb, send, close }: { tb: TableView; send: Props['send']; close: () => void }) {
  const [asks, setAsks] = useState<Card | null>(null), [a, setA] = useState<Good | null>(null)
  const turn = tb.turn === tb.me && (tb.stage.k === 'main' || tb.stage.k === 'roll')
  const go = (card: Card, x?: Good, y?: Good) => (send({ type: 'play', card, a: x, b: y }), close())
  const choose = (k: Good) => (asks === 'tithe' ? go('tithe', k) : a ? go('harvest', a, k) : setA(k))
  return (
    <Sheet title={t('Your cards')} close={close}>
      <ul className="gm-cards">
        {tb.cards.map((c, i) => {
          const fresh = c.turn >= tb.n, ok = turn && !tb.played && !fresh && c.kind !== 'chapel'
          return (
            <li key={i}>
              <b>{t(CARD[c.kind].name)}</b>
              <p>{t(CARD[c.kind].text)}</p>
              {c.kind !== 'chapel' && (
                <button className="btn small primary" disabled={!ok} onClick={() => (c.kind === 'tithe' || c.kind === 'harvest' ? (setA(null), setAsks(c.kind)) : go(c.kind))}>
                  {t(fresh && tb.turn === tb.me ? 'From your next turn' : tb.played && turn ? 'One card per turn' : 'Play##a card')}
                </button>
              )}
              {asks === c.kind && tb.cards.findIndex((x) => x.kind === c.kind) === i && (
                <div className="gm-row gm-ask">
                  <span>{t(asks === 'tithe' ? 'Which good?' : a ? 'And the second?' : 'The first good?')}</span>
                  {GOODS.map((k) => <button key={k} className="gm-pickgood" aria-label={t('Take {good}', { good: t(GOOD_NAME[k]) })} onClick={() => choose(k)}><GoodIcon good={k} /></button>)}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
