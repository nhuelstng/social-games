// Guests say they are ready, the host sees who is. Nobody has to: the host can start at any time.
import { type KartIntent, type KartView, ownerOf } from '../../game/kart/types'
import { t } from '../../lang'
import { sound } from './audio'

/** Everybody the host might be waiting for: one per device. */
const guests = (view: KartView) => view.players.filter((p) => p.connected && p.id !== view.hostId && ownerOf(p.id) === p.id)
export const isReady = (view: KartView, id: string) => !!view.ready?.includes(ownerOf(id))

export function Ready({ view, send }: { view: KartView; send: (i: KartIntent) => void }) {
  const on = isReady(view, view.me)
  return (
    <button className={`kt-btn ready ${on ? '' : 'go'}`} aria-pressed={on} onClick={() => (sound.unlock(), on || sound.hop(), send({ type: 'ready', on: !on }))}>
      {on ? t('✓ You’re ready') : t('I’m ready')}
    </button>
  )
}

export function ReadyCount({ view }: { view: KartView }) {
  const all = guests(view), n = all.filter((p) => isReady(view, p.id)).length
  if (!all.length) return null
  return <p className="kt-hostnote">{n === all.length ? t('Everybody’s ready') : t('{n} of {all} ready', { n, all: all.length })}</p>
}
