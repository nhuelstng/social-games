import type { MapId } from '../../../game/kart/maps'
import type { MapLook } from '../world'
import { alm } from './alm'
import { rauhnacht } from './rauhnacht'

/** How every course in game/kart/maps looks. The compiler asks for each of them. */
export const LOOKS: Record<MapId, MapLook> = { alm, rauhnacht }
