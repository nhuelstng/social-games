import type { MapId } from '../../../game/kart/maps'
import type { MapLook } from '../world'
import { alm } from './alm'
import { garmisch } from './garmisch'
import { himmel } from './himmel'
import { muenchen } from './muenchen'
import { rauhnacht } from './rauhnacht'
import { wiesn } from './wiesn'

/** How every course in game/kart/maps looks. The compiler asks for each of them. */
export const LOOKS: Record<MapId, MapLook> = { alm, rauhnacht, muenchen, wiesn, garmisch, himmel }
