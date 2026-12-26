// The back wall of the Wirtsstube: inn sign, window, tiled stove, and on wide
// screens antlers, a shelf of mugs and a cuckoo clock. Pure decoration.
import type { ReactNode } from 'react'
import { Sign } from './art'

const svg = (w: number, h: number, inner: string) =>
  `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`

const WINDOW = svg(
  70,
  84,
  `<rect x="3" y="3" width="64" height="74" fill="#1a2233"/>
  <circle cx="48" cy="22" r="9" fill="#f1e3c0"/><circle cx="16" cy="14" r="1.1" fill="#f1e3c0"/><circle cx="24" cy="60" r="1.1" fill="#f1e3c0"/>
  <path d="M3 3h64v74H3z M35 3v74 M3 40h64" fill="none" stroke="#5e422d" stroke-width="5"/>
  <path d="M0 76 h70 v7 h-70z" fill="#6b4c34"/><path d="M8 76 c0 -6 4 -10 6 -10 c2 0 6 4 6 10z M50 76 c0 -5 3 -8 5 -8 c2 0 5 3 5 8z" fill="#c8463c"/>`,
)

const STOVE = svg(
  108,
  96,
  `<rect width="108" height="96" fill="#2f4a3e"/>
  <g fill="#3d5a4c" stroke="#25392f" stroke-width="2">${[0, 1, 2]
    .flatMap((r) => [0, 1, 2].map((c) => `<rect x="${4 + c * 34}" y="${4 + r * 30}" width="32" height="27" rx="3"/>`))
    .join('')}</g>
  <g fill="#5d7a6a">${[0, 1]
    .flatMap((r) => [0, 1, 2].map((c) => `<circle cx="${20 + c * 34}" cy="${17 + r * 30}" r="4"/>`))
    .join('')}</g>`,
)

const ANTLERS = svg(
  64,
  60,
  `<g fill="#6b4c34"><path d="M22 44 h20 v14 h-20z" fill="#5a3f2b"/><ellipse cx="32" cy="40" rx="9" ry="12"/>
  <path d="M26 32 C16 26 10 14 12 2 L15 2 C15 10 18 18 24 22 C22 14 22 8 24 4 L27 5 C26 12 27 20 30 27Z"/>
  <path d="M38 32 C48 26 54 14 52 2 L49 2 C49 10 46 18 40 22 C42 14 42 8 40 4 L37 5 C38 12 37 20 34 27Z"/>
  <path d="M16 14 L6 12 L7 9 L17 11Z M48 14 L58 12 L57 9 L47 11Z"/></g>`,
)

const SHELF = svg(
  150,
  70,
  `${[10, 44, 78, 112]
    .map((x, i) => {
      const c = i % 2 ? '#8a9ab8' : '#b9b1a0'
      return `<g transform="translate(${x} ${i % 2 ? 10 : 8})"><path d="M2 8 C2 4 26 4 26 8 V50 C26 54 2 54 2 50Z" fill="${c}"/>
      <path d="M26 16 c9 0 9 24 0 24" stroke="${c}" stroke-width="4" fill="none"/><path d="M5 14 h18" stroke="#222a38" stroke-width="1.2" opacity=".4"/></g>`
    })
    .join('')}
  <path d="M0 60 h150 v6 h-150z" fill="#6b4c34"/><path d="M10 66 l6 6 h-4z M134 66 l6 6 h-4z" fill="#5a3f2b"/>`,
)

const CLOCK = svg(
  50,
  92,
  `<path d="M4 26 L25 6 L46 26 V64 H4Z" fill="#5a3f2b"/>
  <circle cx="25" cy="38" r="13" fill="#efe6d2"/><path d="M25 38 V29 M25 38 L31 41" stroke="#222a38" stroke-width="2" stroke-linecap="round"/>
  <path d="M18 64 v18 M32 64 v12" stroke="#c9a24a" stroke-width="1.4"/><circle cx="18" cy="86" r="4" fill="#c9a24a"/><circle cx="32" cy="80" r="4" fill="#c9a24a"/>`,
)

const Item = ({ html, desk = false }: { html: string; desk?: boolean }) => (
  <div className={`sk-w ${desk ? 'desk' : ''}`} dangerouslySetInnerHTML={{ __html: html }} />
)

export const Shelf = () => <Item html={SHELF} desk />

/** `slate` sits between the sign and the window on phones (the desktop slate is a side panel). */
export function Wall({ slate }: { slate?: ReactNode }) {
  return (
    <div className="sk-wall">
      <div className="sk-w sk-sign" aria-hidden>
        <Sign />
      </div>
      {slate}
      <Item html={WINDOW} />
      <Item html={ANTLERS} desk />
      <Item html={STOVE} />
      <Shelf />
      <Item html={CLOCK} desk />
    </div>
  )
}
