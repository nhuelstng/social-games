import type { MapId } from '../../../game/kart/maps'
import type { MapLook } from '../world'
import { alm } from './alm'
import { brenner } from './brenner'
import { christkindl } from './christkindl'
import { garmisch } from './garmisch'
import { himmel } from './himmel'
import { kasladen } from './kasladen'
import { muenchen } from './muenchen'
import { rauhnacht } from './rauhnacht'
import { salz } from './salz'
import { schloss } from './schloss'
import { stamm } from './stamm'
import { stueberl } from './stueberl'
import { sudhaus } from './sudhaus'
import { wiesn } from './wiesn'

/** How every course in game/kart/maps looks. The compiler asks for each of them. */
export const LOOKS: Record<MapId, MapLook> = { alm, rauhnacht, muenchen, wiesn, garmisch, himmel, kasladen, sudhaus, stueberl, christkindl, brenner, schloss, salz, stamm }
