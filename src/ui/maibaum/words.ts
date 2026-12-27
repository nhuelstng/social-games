import { t } from '../../lang'
import type { Verb } from '../../game/maibaum/act'
import { type Mate, type NoiseKind, THIEF, type World } from '../../game/maibaum/types'

/** What it says on the button. */
export const SAY: Record<Verb, string> = {
  lift: 'Lift', drop: 'Let go', tickle: 'Tickle him', pebble: 'Throw a pebble', hand: 'Hand on it!', grab: 'Grab!', whistle: 'Whistle',
}
/** What a noise looks like. */
export const HEAR: Record<NoiseKind, string> = {
  step: 'tap', creak: 'knarz', bump: 'BUMM', drop: 'WUMMS', clatter: 'SCHEPPER', flap: 'flatter', geese: 'GACK GACK', dog: 'WUFF', whistle: 'PFIIII', giggle: 'hihihi',
  caught: 'Hob di!', saved: '', lift: 'Hau ruck', refill: '', stolen: '',
}

/** One line for whoever doesn't know what to do now. */
export function hintFor(w: World, me: Mate, moved: boolean, near: number): string | null {
  const { pole } = w, carriers = w.mates.filter((m) => m.doing === 'hold').length
  if (w.side === THIEF) {
    if (pole.hand >= 0) return pole.tough ? t('He won’t laugh twice. Wait, or run') : t('His hand is on the pole. Tickle him off it')
    if (me.doing === 'hold') return carriers < 2 ? t('Too heavy alone. Somebody has to come and lift') : t('Carry it over the border. Stand still and it swings around you')
    if (pole.up && near > 3) return t('They are carrying. Go and help, or lure the watch away')
    if (near > 9) return t('Sneak to the maypole. Push the stick gently and nobody hears you')
    return near > 1.2 ? t('Find a place along the pole') : t('Lift. It takes two')
  }
  if (me.doing === 'hand') return t('Don’t let go until it is saved')
  if (pole.know === 'seen' && moved) return t('There it goes! Get a hand on the pole')
  if (pole.know === 'gone') return t('The pole is gone. Listen, and check the roads')
  if (pole.know === 'last') return t('This is where you saw it last')
  if (w.foes.length) return t('Thief! Run and grab them')
  if (me.oil < 0.3) return t('Your lantern is going out. Fill it up under a street lamp')
  return t('Do your rounds and listen. The chalk ring is off limits as long as the pole lies in it')
}
