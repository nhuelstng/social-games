// The two books every lord keeps: how people feel and why, and what there is.
import type { ReactNode } from 'react'
import { lang, t } from '../../lang'
import { FOODS, type Good, GOOD, GOODS, LOT, RATIONS, type Store, TAXDAY, TAXES } from '../../game/fortress/catalog'
import { ix, type Reason, type Sim } from '../../game/fortress/sim'
import type { Cmd } from '../../game/fortress/types'
import { Icon } from '../bavaria/art'
import { Mood, Picture } from './art'

const Book = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <section className="ft-book" role="dialog" aria-label={title}>
    <header>
      <h3>{title}</h3>
      <button className="bv-x" aria-label={t('Close')} onClick={onClose}><Icon name="close" /></button>
    </header>
    {children}
  </section>
)

export const REASONS: Record<Reason, [string, string]> = {
  tax: ['Gifts', 'Taxes'], ration: ['Full plates', 'Empty plates'], variety: ['Different things to eat', ''], beer: ['Beer', ''], faith: ['A chapel', ''],
  maypole: ['The maypole', ''], pranger: ['', 'The pillory'], size: ['', 'So many people'], crowd: ['', 'Not enough beds'],
}
export function Household({ sim, own, send, onClose }: { sim: Sim; own: number; send: (c: Cmd) => void; onClose: () => void }) {
  const p = sim.s.lords[own], why = sim.reasons(own), sum = why.reduce((a, [, n]) => a + n, 0), folk = sim.folk(own), beds = sim.beds(own), idle = sim.idle(own), sign = (n: number) => `${n > 0 ? '+' : ''}${lang === 'en' ? n : String(n).replace('.', ',')}`
  return (
    <Book title={t('Household')} onClose={onClose}>
      <p className="ft-mood">
        <Mood mood={p.mood} />
        <b>{Math.round(p.mood)}</b>
        <span>{t(p.mood < 50 ? 'People are leaving. Above 50 they come back.' : folk >= beds ? 'People would like to come, but every bed is taken.' : sum < 0 ? 'People come, but the mood is sinking. Below 50 they leave.' : 'People come from all around.')}</span>
      </p>
      <ul className="ft-why">
        {why.map(([k, n]) => <li key={k} className={n < 0 ? 'bad' : ''}><span>{t(k === 'tax' && n > 0 && p.tax === 1 ? 'No taxes' : REASONS[k][n < 0 ? 1 : 0])}</span><b>{sign(n)}</b></li>)}
        <li className={`sum ${sum < 0 ? 'bad' : ''}`}><span>{t('Together')}</span><b>{sign(sum)}</b></li>
      </ul>
      <Pick label={t('Taxes')} note={t('{n} gold a minute', { n: sign(Math.round((folk * TAXES[p.tax].gold * 60) / TAXDAY)) })} options={TAXES} value={p.tax} onPick={(n) => send({ c: 'tax', n })} />
      <Pick label={t('Rations')} note={t('{n} portions left', { n: Math.floor(sim.food(own)) })} options={RATIONS} value={p.ration} onPick={(n) => send({ c: 'ration', n })} />
      <p className="ft-small">{idle ? t('{n} people, {beds} beds, {idle} without work.', { n: folk, beds, idle }) : t('{n} people, {beds} beds, everybody has work.', { n: folk, beds })}</p>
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
            {t(o.name)}
            <small>{o.mood > 0 ? '+' : ''}{o.mood}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

export const SHELVES: [Store, string][] = [['stock', 'Stockpile'], ['larder', 'Larder'], ['arms', 'Armoury']]
export function Storehouse({ sim, own, send, onClose }: { sim: Sim; own: number; send: (c: Cmd) => void; onClose: () => void }) {
  const p = sim.s.lords[own], market = sim.count(own, 'market') > 0
  return (
    <Book title={t(market ? 'Stores and market' : 'Stores')} onClose={onClose}>
      <p className="ft-small">{market ? t('Everything changes hands in lots of {lot}. You have {n} gold.', { lot: LOT, n: Math.floor(p.gold) }) : t('Build a market to buy and sell.')}</p>
      {SHELVES.map(([st, name]) => {
        const holds = Math.floor(sim.holds(own, st)), room = sim.room(own, st)
        return (
          <div key={st} className="ft-shelf">
            <p><b>{t(name)}</b> <span className={holds > room - 8 ? 'low' : ''}>{t('{n} of {all}', { n: holds, all: room })}</span></p>
            <ul>
              {(st === 'larder' ? FOODS : GOODS.filter((g) => GOOD[g].store === st)).map((g: Good) => {
                const n = Math.floor(p.goods[ix(g)]), price = GOOD[g].price * LOT
                return (
                  <li key={g}>
                    <Picture of={g} />
                    <span>{t(GOOD[g].name)}</span>
                    <b>{n}</b>
                    {market && (
                      <>
                        <button aria-label={t('Sell {n} {good} for {gold} gold', { n: LOT, good: t(g), gold: Math.floor(price / 2) })} disabled={n < LOT} onClick={() => send({ c: 'trade', g, sell: true })}>{t('Sell')} <em>+{Math.floor(price / 2)}</em></button>
                        <button aria-label={t('Buy {n} {good} for {gold} gold', { n: LOT, good: t(g), gold: price })} disabled={p.gold < price || holds + LOT > room} onClick={() => send({ c: 'trade', g, sell: false })}>{t('Buy')} <em>−{price}</em></button>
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
