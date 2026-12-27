// The screens of the party games: every folder in src/ui with an `info.ts(x)`
// that exports `info`. Only the icon and the backdrop of the name screen load
// with the page; `Room` is a lazy import, so nobody downloads games they don't open.
import type { ComponentType, LazyExoticComponent } from 'react'
import type { GameInfo } from '../games'
import type { GameRoomProps } from '../Room'

export interface PartyUi extends GameInfo {
  /** Place on its shelf in the menu; the oldest games come first. */
  order: number
  /** Class for the name screen and the loading screen; override the colour tokens here. */
  homeClass: string
  /** Decoration behind the name screen. */
  Backdrop: ComponentType
  Room: LazyExoticComponent<ComponentType<GameRoomProps>>
}

const found = import.meta.glob<{ info: PartyUi }>('../*/info.tsx', { eager: true })

export const PARTY_UI: PartyUi[] = Object.values(found)
  .map((m) => m.info)
  .sort((a, b) => a.order - b.order)

export const partyUi = (id: string | null | undefined) => PARTY_UI.find((g) => g.id === id)
