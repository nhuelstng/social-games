// The evening: two rows of stools, the shelf, and whoever wants something.
import { useEffect, useRef, useState } from 'react'
import { OCCASION, SHOP, wanted } from '../../game/boazn/day'
import { DOOR_MS, LAST_FROM, MERRY, SPERRSTUND } from '../../game/boazn/night'
import { person, short, within } from '../../game/boazn/people'
import { GOODS, type Bar, type BzIntent, type BzView, type Guest, type Item, type Night, type Note, type RunView } from '../../game/boazn/types'
import { t, type Vars } from '../../lang'
import { rich } from '../../lang/rich'
import { play, buzz } from '../kuchlchaos/sound'
import { ItemIcon, Neighbour, Sign, Wall } from './art'
import { Street } from './BzRoom'
import { Face } from './faces'

const clock = (t: number) => {
  // Six in the evening until eleven, then on past midnight.
  const m = 18 * 60 + Math.floor((t / SPERRSTUND) * 300 / 5) * 5
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`
}

const cap = (s: string) => s.replace(/^./u, (c) => c.toUpperCase())
/** "the postman", as it stands in the middle of a sentence. */
const inside = (id: string) => t(within(person(id).name))
/** What the host noted down, in the language of this phone. */
const told = (x: Note) => {
  const vars: Vars = {}
  for (const k in x.vars) vars[k] = typeof x.vars[k] === 'string' ? t(within(x.vars[k])) : x.vars[k]
  return cap(t(x.text, vars))
}

/** Sounds and shakes for what is new since the last picture. */
function useNews(n: Night) {
  const seen = useRef(n.n)
  const [fresh, setFresh] = useState<Note[]>([])
  useEffect(() => {
    const news = n.notes.filter((x) => x.id >= seen.current)
    seen.current = n.n
    if (!news.length) return
    setFresh((f) => [...f, ...news].slice(-4))
    for (const x of news) {
      if (x.text.startsWith('Luggi sings')) play('band')
      else if (x.text.startsWith('A brawl') || x.text.startsWith('Police')) play(x.text.startsWith('Police') ? 'lost' : 'late'), buzz(200)
      else if (x.text.endsWith('getting up!')) play('event'), buzz([80, 60, 80])
      else if (x.kind === 'money') play('clink')
      else if (x.kind === 'good') play('hand')
      else if (x.kind === 'bad') play('oops')
    }
    const t = setTimeout(() => setFresh((f) => f.filter((x) => !news.includes(x))), 3200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.n])
  return fresh
}

export function NightView({ view, run, bar, night: n, now, send }: { view: BzView; run: RunView; bar: Bar; night: Night; now: number; send: (i: BzIntent) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const news = useNews(n)
  const door = n.guests.filter((g) => g.seat < 0), late = n.t >= SPERRSTUND
  const urgent = [...n.guests].filter((g) => g.seat >= 0 && g.want).sort((a, b) => a.want!.until - b.want!.until)[0]
  const sel = n.guests.find((g) => g.id === picked && g.seat >= 0) ?? null
  const row = run.stools / 2, open = n.guests.reduce((a, g) => a + g.tab, 0)
  const wait = run.startAt - now

  if (n.closed)
    return (
      <div className="content bz-closed">
        <h2>{t(n.closed === 'police' ? 'Closed by the police' : 'Chairs up')}</h2>
        <section className="bz-mat bz-last">
          <dl>
            <div><dt>{t('Bills')}</dt><dd>{n.sum.taken} €</dd></div>
            <div><dt>{t('Tips')}</dt><dd>{n.sum.tips} €</dd></div>
            {n.sum.back > 0 && <div><dt>{t('Old Deckel')}</dt><dd>{n.sum.back} €</dd></div>}
            {n.sum.lost > 0 && <div className="bad"><dt>{t('Damage, fines, taxis')}</dt><dd>−{n.sum.lost} €</dd></div>}
            {n.sum.owed > 0 && <div><dt>{t('New on the Deckel')}</dt><dd>{n.sum.owed} €</dd></div>}
            <div><dt>{t('Went home happy')}</dt><dd>{t('{n} of {all}', { n: n.sum.happy, all: n.sum.guests })}</dd></div>
          </dl>
        </section>
        {run.street.some((b) => b.open && !b.open.closed) && <p className="bz-hint">{t('Next door the lights are still on…')}</p>}
        <Street view={view} run={run} />
      </div>
    )

  const stool = (seat: number) => {
    const g = n.guests.find((x) => x.seat === seat)
    if (!g) {
      return (
        <button key={seat} className={`bz-stool ${door.length ? 'free' : ''}`} disabled={!door.length} aria-label={door.length ? t('Seat {name} on stool {n}', { name: t(person(door[0].who).name), n: seat + 1 }) : t('Stool {n}, empty', { n: seat + 1 })} onClick={() => send({ type: 'seat', g: door[0].id, seat })}>
          {door.length > 0 && <span className="plus">{t('Here')}</span>}
          {seat === 0 && <small>{t('Gerda’s')}</small>}
        </button>
      )
    }
    const fighting = !!n.fight && (n.fight.a === g.id || n.fight.b === g.id), sings = g.song > n.t
    const said = news.filter((x) => x.g === g.id).at(-1)
    return (
      <button key={seat} data-g={g.id} data-who={g.who} className={`bz-guest ${sel?.id === g.id ? 'on' : ''} ${fighting ? 'fights' : ''} ${g.pegel > 72 && !g.asleep ? 'sways' : ''}`} aria-label={describe(g)} onClick={() => setPicked(g.id)}>
        {g.asleep ? <span className="bz-bubble zzz">{'Zzz'}</span> : sings ? <span className="bz-bubble song">♪ ♫</span> : g.want ? <Bubble g={g} at={n.t} /> : null}
        <Face who={g.who} mood={g.mood} pegel={g.pegel} asleep={g.asleep} sings={sings} angry={fighting} />
        <span className="bz-mug" aria-hidden><i style={{ height: `${g.pegel}%` }} className={g.pegel > 72 ? 'full' : g.pegel >= MERRY ? 'merry' : ''} /></span>
        <span className="bz-name">{t(short(g.who))}{g.tab > 0 && <em>{g.tab} €</em>}</span>
        {said && <span className={`bz-said ${said.kind}`} key={said.id}>{told(said)}</span>}
      </button>
    )
  }

  return (
    <div className={`bz-night ${run.stools > 6 ? 'many' : ''}`}>
      <div className="bz-hud">
        <span className={`bz-clock ${late ? 'late' : ''}`} role="timer">{clock(n.t)}</span>
        <span className="bz-till"><b>{bar.money} €{open > 0 && <em>{t('+ {n} € to pay', { n: open })}</em>}</b><small><Sign name={n.occasion} />{t(OCCASION[n.occasion].name)}</small></span>
        <Neighbour heat={n.heat} />
      </div>

      <div className="bz-room-in">
        <div className={`bz-door ${door.length || late ? '' : 'wall'}`}>
          {door.length ? (
            <>
              <Face who={door[0].who} mood={door[0].mood} pegel={door[0].pegel} />
              <p>
                <b>{t(person(door[0].who).name)}</b> {t(person(door[0].who).quirk)}
                <i className="bz-patience"><i style={{ width: `${Math.max(0, ((door[0].next - n.t) / DOOR_MS) * 100)}%` }} /></i>
              </p>
              {door.length > 1 && <span className="more">+{door.length - 1}</span>}
            </>
          ) : (
            late ? <p className="calm">{t('After hours: every drink costs half as much again.')}</p> : <Wall gear={bar.gear} />
          )}
        </div>
        <div className="bz-row back">{Array.from({ length: row }, (_, i) => stool(row + i))}</div>
        <div className="bz-row">{Array.from({ length: row }, (_, i) => stool(i))}</div>
        <div className="bz-news" aria-live="polite">
          {news.filter((x) => !n.guests.some((g) => g.id === x.g && g.seat >= 0)).slice(-2).map((x) => <p key={x.id} className={x.kind}>{told(x)}</p>)}
        </div>
      </div>

      <div className="bz-counter">
        {n.fight ? (
          <Fight n={n} bar={bar} send={send} />
        ) : (
          <Hands g={sel ?? urgent ?? null} n={n} bar={bar} send={(i) => (i.type === 'serve' && play('clink'), i.type === 'home' && setPicked(null), send(i))} />
        )}
        {n.t >= LAST_FROM && !n.fight && (
          <button className="bz-last-call" onClick={() => send({ type: 'close' })}>
            {t(late ? 'Last orders! Everybody pays and goes home' : 'Last orders! Close early')}
          </button>
        )}
      </div>
      {wait > 0 && <div className="bz-opening"><Sign name={n.occasion} /><h2>{t(OCCASION[n.occasion].name)}</h2><p>{t(OCCASION[n.occasion].what)}</p></div>}
    </div>
  )
}

const describe = (g: Guest) => {
  const w = g.want, state = t(g.asleep ? 'asleep' : g.pegel > 72 ? 'full' : g.pegel >= MERRY ? 'merry' : 'sober')
  const wish = w && (w.kind === 'item' ? t('wants {item}', { item: t(wanted(w.item)) }) : t(w.kind === 'talk' ? 'wants to talk' : w.kind === 'tab' ? 'asks for the Deckel' : 'wants to buy a round'))
  return [t(person(g.who).name), state, wish].filter(Boolean).join(', ')
}

function Bubble({ g, at }: { g: Guest; at: number }) {
  const w = g.want!, left = Math.max(0, (w.until - at) / (w.until - w.from))
  return (
    <span className={`bz-bubble ${left < 0.35 ? 'soon' : ''}`}>
      {w.kind === 'item' ? <ItemIcon item={w.item} /> : w.kind === 'talk' ? <b>…</b> : w.kind === 'tab' ? <b className="word">{t('Deckel?')}</b> : <b className="word">{t('A round!')}</b>}
      <i className="bz-patience"><i style={{ width: `${left * 100}%` }} /></i>
    </span>
  )
}

function Fight({ n, bar, send }: { n: Night; bar: Bar; send: (i: BzIntent) => void }) {
  const f = n.fight!, [a, b] = [f.a, f.b].map((id) => n.guests.find((g) => g.id === id)?.who ?? 'post')
  return (
    <div className="bz-fight" role="alert">
      <p>{rich('<b>{one}</b> and <b>{two}</b> are getting up. {n} seconds till something breaks.', { one: cap(inside(a)), two: inside(b), n: Math.max(0, Math.ceil((f.until - n.t) / 1000)) })}</p>
      <div>
        <button onClick={() => send({ type: 'fight', how: 'calm' })}><b>{t('“Sit down!”')}</b><small>{t('might work')}</small></button>
        <button disabled={bar.stock.schnaps < 2} onClick={() => send({ type: 'fight', how: 'shot' })}><b>{t('Two Obstler')}</b><small>{t('on the house')}</small></button>
        <button onClick={() => send({ type: 'fight', how: 'out' })}><b>{t('{name}, out!', { name: t(person(a).name) })}</b><small>{t('the bill is lost')}</small></button>
      </div>
    </div>
  )
}

function Hands({ g, n, bar, send }: { g: Guest | null; n: Night; bar: Bar; send: (i: BzIntent) => void }) {
  const w = g?.want, asks = w?.kind === 'item' ? w.item : null
  const p = g && person(g.who)
  const items: Item[] = [...GOODS, 'wasser']
  return (
    <>
      <div className="bz-about">
        {!g || !p ? (
          <p className="calm">{t('Tap a guest to serve, listen, or send them home.')}</p>
        ) : g.asleep ? (
          <>
            <p>{rich('<b>{name}</b> is asleep. Half the bill is all you’ll find in the pockets.', { name: cap(inside(g.who)) })}</p>
            <button className="home" onClick={() => send({ type: 'home', g: g.id })}>{t('Call a taxi')}</button>
          </>
        ) : w?.kind === 'talk' ? (
          <div className="bz-talk">
            <p>{rich('<b>{name}:</b> “{text}”', { name: t(p.name), text: t((p.lines[w.line] ?? p.lines[0]).say) })}</p>
            <div>
              {[true, false].map((yes) => (
                <button key={String(yes)} onClick={() => send({ type: 'answer', g: g.id, yes })}>{t((p.lines[w.line] ?? p.lines[0])[yes !== w.flip ? 'right' : 'wrong'])}</button>
              ))}
            </div>
          </div>
        ) : w?.kind === 'tab' ? (
          <div className="bz-talk">
            <p>{rich(bar.debts[g.who] ? '<b>{name}:</b> “Put it on the Deckel?” That’s {n} €, and {old} € are open already.' : '<b>{name}:</b> “Put it on the Deckel?” That’s {n} €.', { name: t(p.name), n: g.tab, old: bar.debts[g.who] })}</p>
            <div>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: true })}>{t('“Of course.”')}</button>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: false })}>{t('“You pay now.”')}</button>
            </div>
          </div>
        ) : w?.kind === 'round' ? (
          <div className="bz-talk">
            <p>{rich('<b>{name}:</b> “A Helles for everybody! On me!”', { name: t(p.name) })}</p>
            <div>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: true })}>{t('“You heard it!”')}</button>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: false })}>{t('“They’ve had enough.”')}</button>
            </div>
          </div>
        ) : (
          <>
            <p>{asks ? rich('<b>{name}</b> wants <b>{item}</b>.', { name: cap(inside(g.who)), item: t(wanted(asks)) }) : <b>{t(p.name)}</b>}{' '}{asks ? (bar.stock[asks] < 1 ? t('There’s none left. Offer something else?') : g.pegel > 72 ? t('That could be one too many.') : '') : t(p.quirk)}</p>
            <button className="home" onClick={() => send({ type: 'home', g: g.id })}>{g.tab ? t('Pay {n} € and go home', { n: g.tab }) : t('Send home')}</button>
          </>
        )}
      </div>
      <div className="bz-shelf">
        {items.map((i) => {
          const left = i === 'wasser' ? null : bar.stock[i]
          const ok = !!g && !g.asleep && g.seat >= 0 && (i === 'wasser' ? !!asks || g.pegel >= MERRY : !!asks && left! > 0)
          const name = t(i === 'wasser' ? 'Water' : SHOP[i].name)
          return (
            <button key={i} data-item={i} className={asks === i ? 'asked' : ''} disabled={!ok} aria-label={left === null ? name : `${name}, ${t('{n} left', { n: left })}`} onClick={() => g && send({ type: 'serve', g: g.id, item: i })}>
              <ItemIcon item={i} />
              <b>{name}</b>
              <small className={left !== null && left < 3 ? 'low' : ''}>{left ?? t('free')}</small>
            </button>
          )
        })}
      </div>
    </>
  )
}
