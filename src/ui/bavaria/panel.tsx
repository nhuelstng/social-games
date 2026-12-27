// Buttons and bars around the picture, for every game with a map like this one.
import { useEffect, useState } from 'react'
import { t } from '../../lang'
import { sound } from '../kart/audio'
import { Icon, type IconName } from './art'

/** A button that has to be pressed twice. */
export function useSure() {
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const off = setTimeout(() => setSure(false), 2500)
    return () => clearTimeout(off)
  }, [sure])
  return [sure, setSure] as const
}
export function Sure({ label, onSure }: { label: string; onSure: () => void }) {
  const [sure, setSure] = useSure()
  return <button className="btn" onClick={() => (sure ? onSure() : setSure(true))}>{sure ? t('Sure?') : label}</button>
}

export interface Btn {
  key: string
  name: string
  about: string
  icon?: IconName
  /** Why not, or null. */
  off: string | null
  poor?: boolean
  on?: boolean
  /** Only counts when pressed twice. */
  twice?: boolean
  do: () => void
}
export function Action({ b, n, pic, cost, onPoor }: { b: Btn; n: number; pic?: React.ReactNode; cost?: React.ReactNode; onPoor: () => void }) {
  const [sure, setSure] = useSure()
  return (
    <button
      className={`bv-action ${b.on || sure ? 'on' : ''} ${b.poor ? 'poor' : ''} ${cost ? '' : 'plain'}`} disabled={!!b.off} title={`${b.name}: ${b.about}`} aria-label={b.name}
      onClick={() => (b.poor ? onPoor() : b.twice && !sure ? setSure(true) : (sound.tick(), b.do()))}
    >
      {pic ?? (b.icon && <Icon name={b.icon} className="big" />)}
      <span>{sure ? t('Sure?') : b.name}</span>
      {b.off ? <small className="bv-off">{b.off}</small> : cost && <small className="bv-cost">{cost}</small>}
      {n > 0 && n < 10 && <kbd>{n}</kbd>}
    </button>
  )
}
export const Health = ({ hp, max }: { hp: number; max: number }) => (
  <span className="bv-health" aria-label={t('{n} of {all} health', { n: Math.ceil(hp), all: max })}><i style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%`, background: hp > max * 0.6 ? '#4c9a2a' : hp > max * 0.3 ? '#d98a12' : '#c8321f' }} /></span>
)
