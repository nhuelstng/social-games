// Playing: the map, who has what, your goods, and what you can do right now.
import { useEffect, useRef, useState } from 'react'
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
  t: TableView
  now: number
  send: (i: GmIntent) => void
}
type Open = 'trade' | 'cards' | 'news' | null
const LABEL: Record<Buy, string> = { road: 'Road', farm: 'Farm', market: 'Market', card: 'Card' }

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

export function Table({ view, t, now, send }: Props) {
  const [build, setBuild] = useState<Buy | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const [hint, setHint] = useState<string | null>(null)
  const { stage, me } = t, mine = me === t.turn, main = mine && stage.k === 'main'

  // A new situation: whatever was half chosen is over.
  const at = `${t.n} ${stage.k} ${stage.k === 'setup' ? `${stage.step} ${stage.farm}` : ''} ${mine}`
  useEffect(() => {
    setBuild(null)
    setChosen(null)
    setHint(null)
  }, [at, Object.keys(t.roads).length])
  useEffect(() => setOpen((o) => (o === 'news' ? o : null)), [t.n])
  const needed = me !== null && t.waiting.includes(me)
  const first = useRef(true)
  useEffect(() => {
    if (needed && !first.current) navigator.vibrate?.(60)
    first.current = false
  }, [needed && t.n])

  const pick: Pick | null = !mine || me === null ? null
    : stage.k === 'setup' ? (stage.farm === null ? { kind: 'farm', spots: farmSpots(t, me) } : { kind: 'road', spots: roadSpots(t, me) })
    : stage.k === 'free' ? { kind: 'road', spots: roadSpots(t, me) }
    : stage.k === 'robber' ? { kind: 'robber', spots: t.land.hexes.map((_, i) => i).filter((i) => i !== t.robber) }
    : main && build === 'road' ? { kind: 'road', spots: roadSpots(t, me) }
    : main && build === 'farm' ? { kind: 'farm', spots: farmSpots(t, me) }
    : main && build === 'market' ? { kind: 'market', spots: marketSpots(t, me) }
    : null
  const place = () => {
    if (pick && chosen !== null) send({ type: pick.kind, at: chosen })
    setBuild(null)
    setChosen(null)
  }

  const missing = (b: Buy) => (t.hand ? pileText(Object.fromEntries(GOODS.map((k) => [k, Math.max(0, ((COST[b] as Partial<Goods>)[k] ?? 0) - t.hand![k])])) as Goods) : '')
  const want = (b: Buy) => {
    setHint(null)
    setChosen(null)
    if (build === b) return setBuild(null)
    if (!has(t.hand!, COST[b])) return setBuild(null), setHint(`For a ${LABEL[b].toLowerCase()} you still need ${missing(b)}.`)
    if (b === 'card') return t.deck ? send({ type: 'buy' }) : setHint('There are no cards left.')
    const spots = b === 'road' ? roadSpots(t, me!) : b === 'farm' ? farmSpots(t, me!) : marketSpots(t, me!)
    if (!spots.length) return setHint(b === 'farm' ? 'No free place on your roads. Farms need two roads between them.' : b === 'market' ? 'A market grows out of a farm, and you have none left.' : 'No room for another road.')
    setBuild(b)
  }

  const slow = t.waiting.filter((i) => i !== me && t.seats[i].id)
  const status =
    hint ?? (me === null ? `${who(t, t.turn)}’s turn. You are in from the next game.`
    : stage.k === 'setup' ? (mine ? (stage.farm === null ? (stage.step < t.seats.length ? 'Your first farm: tap a corner. High pips and different goods are best.' : 'Your second farm. You get one of every good around it.') : 'And a road from there.') : `${who(t, t.turn)} is looking for a place.`)
    : stage.k === 'drop' ? (needed ? '' : `Kneißl is robbing ${stage.left.map((l) => who(t, l.seat)).join(', ')}.`)
    : !mine ? `${who(t, t.turn)}’s turn.`
    : stage.k === 'roll' ? 'Your turn. Roll the dice!'
    : stage.k === 'robber' ? 'Where does Kneißl go? Nobody harvests there, and you rob a neighbour.'
    : stage.k === 'steal' ? 'Whom do you rob?'
    : stage.k === 'free' ? `Free roads: ${stage.left} left.`
    : build === 'market' ? 'Which farm grows into a market town?'
    : build ? 'Where to?'
    : 'Build, trade, or end your turn.')
  const news = t.news.at(-1)

  return (
    <div className={`gm-table ${needed ? 'mine' : ''}`}>
      <Players t={t} />
      <div className="gm-land">
        <LandMap t={t} pick={pick} chosen={chosen} onChoose={setChosen} />
        {t.dice && stage.k !== 'setup' && <Dice key={`${t.n} ${stage.k === 'roll'}`} dice={t.dice} old={stage.k === 'roll'} />}
        {t.endsAt !== null && <span className={`gm-clock ${t.endsAt - now < 15_000 ? 'soon' : ''}`} role="timer">{formatClock(Math.max(0, t.endsAt - now))}</span>}
      </div>
      <div className="gm-desk">
        <button className="gm-news" onClick={() => setOpen('news')} aria-label="What happened so far">{news ? tell(t, news) : 'Everybody looks for a good place.'}</button>
        <Offers t={t} send={send} />
        {status && <p className="gm-status" role="status">{status}</p>}
        {stage.k === 'steal' && mine && (
          <div className="gm-row">
            {stage.from.map((i) => (
              <button key={i} className="btn small primary" onClick={() => send({ type: 'steal', seat: i })}>{t.seats[i].name} ({t.seats[i].size})</button>
            ))}
          </div>
        )}
        {needed && stage.k === 'drop' && <Drop t={t} n={stage.left.find((l) => l.seat === me)!.n} send={send} />}
        {t.hand && <Hand t={t} send={send} />}
        {pick && chosen !== null ? (
          <div className="gm-row">
            <button className="btn primary" onClick={place}>{pick.kind === 'robber' ? 'Off you go, Kneißl' : 'Build it here'}</button>
            <button className="btn ghost small" onClick={() => (setChosen(null), setBuild(null))}>Not there</button>
          </div>
        ) : mine && stage.k === 'roll' ? (
          <div className="gm-row">
            <button className="btn primary" onClick={() => send({ type: 'roll' })}>Roll the dice</button>
            <button className="btn secondary small" disabled={!t.cards.length} onClick={() => setOpen('cards')}>Cards ({t.cards.length})</button>
          </div>
        ) : t.hand && (stage.k === 'main' || (stage.k === 'roll' && !mine)) && (
          <>
            <div className="gm-build">
              {(Object.keys(COST) as Buy[]).map((b) => (
                <button key={b} aria-pressed={build === b} aria-label={LABEL[b]} className={main && has(t.hand!, COST[b]) ? 'can' : ''} disabled={!main} onClick={() => want(b)}>
                  <b>{LABEL[b]}</b>
                  <Pile goods={COST[b]} />
                </button>
              ))}
            </div>
            <div className="gm-row">
              <button className="btn secondary small" disabled={stage.k !== 'main'} onClick={() => setOpen('trade')}>Trade</button>
              <button className="btn secondary small" disabled={!t.cards.length} onClick={() => setOpen('cards')}>Cards ({t.cards.length})</button>
              {main && <button className="btn primary small" onClick={() => send({ type: 'end' })}>End turn</button>}
            </div>
          </>
        )}
        {isHost(view) && slow.length > 0 && (
          <button className="link gm-skip" onClick={() => send({ type: 'skip' })}>Let the computer play for {slow.map((i) => t.seats[i].name).join(' and ')}</button>
        )}
      </div>
      {open === 'trade' && t.hand && <Trade t={t} send={send} close={() => setOpen(null)} />}
      {open === 'cards' && <Cards t={t} send={send} close={() => setOpen(null)} />}
      {open === 'news' && (
        <Sheet title="What happened" close={() => setOpen(null)}>
          <ol className="gm-log">{[...t.news].reverse().map((n) => <li key={n.id}>{tell(t, n)}</li>)}</ol>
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
        <button className="btn ghost small" onClick={close}>Close</button>
      </div>
    </div>
  )
}

function Players({ t }: { t: TableView }) {
  const last = [...t.news].reverse().find((n) => n.k === 'roll')
  return (
    <ul className="gm-players">
      {t.seats.map((s, i) => (
        <li key={i} className={`${i === t.turn ? 'turn' : ''} ${s.away ? 'away' : ''}`} style={{ borderColor: COLOURS[i] }} aria-current={i === t.turn}>
          <svg viewBox="-20 -20 40 36" aria-hidden><Farm colour={COLOURS[i]} market={false} /></svg>
          <span className="gm-who">
            <b>{i === t.me ? 'You' : s.name}</b>
            <span>
              {s.size} {s.size === 1 ? 'good' : 'goods'}{s.cards > 0 && `, ${s.cards} card${s.cards > 1 ? 's' : ''}`}
            </span>
          </span>
          <span className="gm-points" aria-label={`${i === t.me ? t.mine : s.points} points`}>{i === t.me ? t.mine : s.points}</span>
          {(t.maibaum === i || t.longest === i || (t.stage.k === 'main' && last?.got && total(last.got[i]) > 0)) && (
            <span className="gm-extra">
              {t.maibaum === i && <svg viewBox="-12 -64 24 68" role="img" aria-label="has the Maibaum"><Maibaum /></svg>}
              {t.longest === i && <em>Road {roadLength(t, i)}</em>}
              {t.stage.k === 'main' && last?.got && total(last.got[i]) > 0 && <span className="gm-got">+<Pile goods={last.got[i]} /></span>}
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
  <span className={`gm-dice ${old ? 'old' : ''}`} role="img" aria-label={`Dice: ${dice[0]} and ${dice[1]}`}>
    {dice.map((d, i) => (
      <svg key={i} viewBox="-20 -20 40 40">
        <rect x="-18" y="-18" width="36" height="36" rx="7" fill="#fdf3d9" stroke="#2a2018" strokeWidth="2.500" />
        {PIPS[d].map(([x, y]) => <circle key={`${x}${y}`} cx={x * 9.5} cy={y * 9.5} r="3.600" fill="#a63a2c" />)}
      </svg>
    ))}
  </span>
)

function Hand({ t, send }: { t: TableView; send: Props['send'] }) {
  const [asking, ask] = useState(false)
  const size = total(t.hand!), ready = t.snacks >= SNACKS && t.turn === t.me && t.stage.k === 'main'
  return (
    <>
      <div className={`gm-hand ${size > HAND_LIMIT ? 'many' : ''}`}>
        {GOODS.map((k) => (
          <span key={k} className={t.hand![k] ? '' : 'none'}>
            <GoodIcon good={k} />
            <b key={t.hand![k]}>{t.hand![k]}</b>
          </span>
        ))}
        <button disabled={!ready} aria-label={`${t.snacks} Brotzeiten${ready ? ': swap three for any good' : ''}`} onClick={() => ask(!asking)}>
          <BrotzeitIcon />
          <b>{t.snacks}/{SNACKS}</b>
        </button>
      </div>
      {asking && ready && (
        <div className="gm-row gm-ask">
          <span>Three Brotzeiten for one</span>
          {GOODS.map((k) => <button key={k} className="gm-pickgood" aria-label={`Take ${GOOD_NAME[k]}`} onClick={() => (ask(false), send({ type: 'snack', want: k }))}><GoodIcon good={k} /></button>)}
        </div>
      )}
      {size > HAND_LIMIT && t.stage.k !== 'drop' && <p className="gm-warn">More than {HAND_LIMIT} goods: on a 7, Kneißl takes half.</p>}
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
          <button aria-label={`${label}: more ${GOOD_NAME[k]}`} disabled={goods[k] >= max(k)} onClick={() => set({ ...goods, [k]: goods[k] + 1 })}>
            <GoodIcon good={k} />
            <b>{goods[k] || ''}</b>
          </button>
          <button className="less" aria-label={`${label}: less ${GOOD_NAME[k]}`} disabled={!goods[k]} onClick={() => set({ ...goods, [k]: goods[k] - 1 })}>−</button>
        </span>
      ))}
    </div>
  )
}

function Trade({ t, send, close }: { t: TableView; send: Props['send']; close: () => void }) {
  const [give, setGive] = useState(none), [want, setWant] = useState(none)
  const mine = t.turn === t.me
  const g = GOODS.filter((k) => give[k]), w = GOODS.filter((k) => want[k])
  const bank = mine && g.length === 1 && w.length === 1 && total(want) === 1 && g[0] !== w[0] && give[g[0]] === rate(t, t.me!, g[0])
  const both = GOODS.some((k) => give[k] && want[k])
  return (
    <Sheet title={mine ? 'Trade' : `An offer for ${t.seats[t.turn].name}`} close={close}>
      <Chooser label="You give" goods={give} max={(k) => t.hand![k]} set={setGive} />
      <Chooser label="You get" goods={want} max={() => 4} set={setWant} />
      {both && <p>The same good on both sides is no trade.</p>}
      <button className="btn primary" disabled={!g.length || !w.length || both} onClick={() => (send({ type: 'offer', give, want }), close())}>
        {mine ? 'Ask the others' : `Offer it to ${t.seats[t.turn].name}`}
      </button>
      {mine && (
        <>
          <button className="btn secondary" disabled={!bank} onClick={() => (send({ type: 'bank', give: g[0], want: w[0] }), setGive(none()), setWant(none()))}>Swap at the market</button>
          <p className="gm-rates">
            The market takes{' '}
            {GOODS.map((k) => <span key={k}>{rate(t, t.me!, k)}<GoodIcon good={k} /></span>)}
            {' '}for one of anything.
          </p>
        </>
      )}
    </Sheet>
  )
}

function Offers({ t, send }: { t: TableView; send: Props['send'] }) {
  if (t.me === null || t.stage.k !== 'main') return null
  const me = t.me, mine = t.turn === me
  const line = (o: Offer) => {
    if (o.from === me) {
      const open = mine ? t.seats.map((_, i) => i).filter((i) => i !== me && !o.yes.includes(i) && !o.no.includes(i)) : []
      return (
        <li key={o.id} className="own">
          <span>Your offer: <Pile goods={o.give} /> for <Pile goods={o.want} /></span>
          <span className="gm-row">
            {mine && o.yes.map((i) => <button key={i} className="btn small primary" onClick={() => send({ type: 'deal', id: o.id, seat: i })}>Deal with {t.seats[i].name}</button>)}
            {mine && !o.yes.length && <em>{open.length ? 'They are thinking…' : 'Nobody wants that.'}</em>}
            {!mine && <em>{o.no.length ? 'No, thanks.' : `${t.seats[t.turn].name} is thinking…`}</em>}
            <button className="link" onClick={() => send({ type: 'unoffer' })}>Take it back</button>
          </span>
        </li>
      )
    }
    if (!mine && o.from !== t.turn) return null
    const can = has(t.hand!, o.want), yes = o.yes.includes(me), no = o.no.includes(me)
    if (no) return null
    return (
      <li key={o.id}>
        <span>{t.seats[o.from].name} gives <Pile goods={o.give} /> for <Pile goods={o.want} /></span>
        <span className="gm-row">
          {yes ? <em>You said yes.</em> : <button className="btn small primary" disabled={!can} onClick={() => send({ type: 'answer', id: o.id, yes: true })}>{can ? 'Yes' : 'You don’t have that'}</button>}
          <button className="btn small secondary" onClick={() => send({ type: 'answer', id: o.id, yes: false })}>No</button>
        </span>
      </li>
    )
  }
  const lines = t.offers.map(line).filter(Boolean)
  return lines.length > 0 && <ul className="gm-offers" aria-live="polite">{lines}</ul>
}

function Drop({ t, n, send }: { t: TableView; n: number; send: Props['send'] }) {
  const [goods, set] = useState(none), left = n - total(goods)
  return (
    <div className="gm-drop">
      <p className="gm-status">Kneißl takes half of what you have. Choose {n} goods to give up.</p>
      <Chooser label="Give up" goods={goods} max={(k) => (left ? t.hand![k] : 0)} set={set} />
      <button className="btn primary" disabled={left > 0} onClick={() => send({ type: 'drop', goods })}>{left > 0 ? `${left} more` : 'Take it, then'}</button>
    </div>
  )
}

function Cards({ t, send, close }: { t: TableView; send: Props['send']; close: () => void }) {
  const [asks, setAsks] = useState<Card | null>(null), [a, setA] = useState<Good | null>(null)
  const turn = t.turn === t.me && (t.stage.k === 'main' || t.stage.k === 'roll')
  const go = (card: Card, x?: Good, y?: Good) => (send({ type: 'play', card, a: x, b: y }), close())
  const choose = (k: Good) => (asks === 'tithe' ? go('tithe', k) : a ? go('harvest', a, k) : setA(k))
  return (
    <Sheet title="Your cards" close={close}>
      <ul className="gm-cards">
        {t.cards.map((c, i) => {
          const fresh = c.turn >= t.n, ok = turn && !t.played && !fresh && c.kind !== 'chapel'
          return (
            <li key={i}>
              <b>{CARD[c.kind].name}</b>
              <p>{CARD[c.kind].text}</p>
              {c.kind !== 'chapel' && (
                <button className="btn small primary" disabled={!ok} onClick={() => (c.kind === 'tithe' || c.kind === 'harvest' ? (setA(null), setAsks(c.kind)) : go(c.kind))}>
                  {fresh && t.turn === t.me ? 'From your next turn' : t.played && turn ? 'One card per turn' : 'Play'}
                </button>
              )}
              {asks === c.kind && t.cards.findIndex((x) => x.kind === c.kind) === i && (
                <div className="gm-row gm-ask">
                  <span>{asks === 'tithe' ? 'Which good?' : a ? 'And the second?' : 'The first good?'}</span>
                  {GOODS.map((k) => <button key={k} className="gm-pickgood" aria-label={`Take ${GOOD_NAME[k]}`} onClick={() => choose(k)}><GoodIcon good={k} /></button>)}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
