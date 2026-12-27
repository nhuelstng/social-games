// The two books every lord keeps: how people feel and why, and what there is.
import type { ReactNode } from 'react'
import { FOODS, type Good, GOOD, GOODS, LOT, RATIONS, type Store, TAXDAY, TAXES } from '../../game/fortress/catalog'
import { ix, type Reason, type Sim } from '../../game/fortress/sim'
import type { Cmd } from '../../game/fortress/types'
import { Icon } from '../bavaria/art'
import { Mood, Picture } from './art'

const Book = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <section className="ft-book" role="dialog" aria-label={title}>
    <header>
      <h3>{title}</h3>
      <button className="bv-x" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    </header>
    {children}
  </section>
)

const WHY: Record<Reason, [string, string]> = {
  tax: ['Gifts', 'Taxes'], ration: ['Full plates', 'Empty plates'], variety: ['Different things to eat', ''], beer: ['Beer', ''], faith: ['A chapel', ''],
  maypole: ['The maypole', ''], pranger: ['', 'The pillory'], size: ['', 'So many people'], crowd: ['', 'Not enough beds'],
}
export function Household({ sim, own, send, onClose }: { sim: Sim; own: number; send: (c: Cmd) => void; onClose: () => void }) {
  const p = sim.s.lords[own], why = sim.reasons(own), sum = why.reduce((a, [, n]) => a + n, 0), folk = sim.folk(own), beds = sim.beds(own), idle = sim.idle(own), sign = (n: number) => `${n > 0 ? '+' : ''}${n}`
  return (
    <Book title="Household" onClose={onClose}>
      <p className="ft-mood">
        <Mood mood={p.mood} />
        <b>{Math.round(p.mood)}</b>
        <span>{p.mood < 50 ? 'People are leaving. Above 50 they come back.' : folk >= beds ? 'People would like to come, but every bed is taken.' : sum < 0 ? 'People come, but the mood is sinking. Below 50 they leave.' : 'People come from all around.'}</span>
      </p>
      <ul className="ft-why">
        {why.map(([k, n]) => <li key={k} className={n < 0 ? 'bad' : ''}><span>{k === 'tax' && n > 0 && p.tax === 1 ? 'No taxes' : WHY[k][n < 0 ? 1 : 0]}</span><b>{sign(n)}</b></li>)}
        <li className={`sum ${sum < 0 ? 'bad' : ''}`}><span>Together</span><b>{sign(sum)}</b></li>
      </ul>
      <Pick label="Taxes" note={`${sign(Math.round((folk * TAXES[p.tax].gold * 60) / TAXDAY))} gold a minute`} options={TAXES} value={p.tax} onPick={(n) => send({ c: 'tax', n })} />
      <Pick label="Rations" note={`${Math.floor(sim.food(own))} portions left`} options={RATIONS} value={p.ration} onPick={(n) => send({ c: 'ration', n })} />
      <p className="ft-small">{folk} people, {beds} beds, {idle ? `${idle} without work` : 'everybody has work'}.</p>
    </Book>
  )
}
function Pick({ label, note, options, value, onPick }: { label: string; note: string; options: readonly { name: string; mood: number }[]; value: number; onPick: (n: number) => void }) {
  return (
    <div className="ft-pick">
      <p><b>{label}</b> {note}</p>
      <div role="radiogroup" aria-label={label}>
        {options.map((o, i) => (
          <button key={o.name} role="radio" aria-checked={i === value} onClick={() => onPick(i)}>
            {o.name}
            <small>{o.mood > 0 ? '+' : ''}{o.mood}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

const SHELVES: [Store, string][] = [['stock', 'Stockpile'], ['larder', 'Larder'], ['arms', 'Armoury']]
export function Storehouse({ sim, own, send, onClose }: { sim: Sim; own: number; send: (c: Cmd) => void; onClose: () => void }) {
  const p = sim.s.lords[own], market = sim.count(own, 'market') > 0
  return (
    <Book title={market ? 'Stores and market' : 'Stores'} onClose={onClose}>
      <p className="ft-small">{market ? `Everything changes hands in lots of ${LOT}. You have ${Math.floor(p.gold)} gold.` : 'Build a market to buy and sell.'}</p>
      {SHELVES.map(([st, name]) => {
        const holds = Math.floor(sim.holds(own, st)), room = sim.room(own, st)
        return (
          <div key={st} className="ft-shelf">
            <p><b>{name}</b> <span className={holds > room - 8 ? 'low' : ''}>{holds} of {room}</span></p>
            <ul>
              {(st === 'larder' ? FOODS : GOODS.filter((g) => GOOD[g].store === st)).map((g: Good) => {
                const n = Math.floor(p.goods[ix(g)]), price = GOOD[g].price * LOT
                return (
                  <li key={g}>
                    <Picture of={g} />
                    <span>{GOOD[g].name}</span>
                    <b>{n}</b>
                    {market && (
                      <>
                        <button aria-label={`Sell ${LOT} ${g} for ${Math.floor(price / 2)} gold`} disabled={n < LOT} onClick={() => send({ c: 'trade', g, sell: true })}>Sell <em>+{Math.floor(price / 2)}</em></button>
                        <button aria-label={`Buy ${LOT} ${g} for ${price} gold`} disabled={p.gold < price || holds + LOT > room} onClick={() => send({ c: 'trade', g, sell: false })}>Buy <em>−{price}</em></button>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </Book>
  )
}
