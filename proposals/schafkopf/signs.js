// Wirtshausschild marks: a wrought-iron bracket holding a board that shows
// the sheep's head or the Sau. sign(variant, palette) returns an SVG string.
import { SUITS } from './cards.js'

export function sheep(c) {
  return `<g>
    <g fill="${c.wool}"><circle cx="30" cy="34" r="14"/><circle cx="50" cy="25" r="16"/><circle cx="70" cy="34" r="14"/><circle cx="26" cy="50" r="11"/><circle cx="74" cy="50" r="11"/></g>
    <path d="M32 48 C21 44 12 49 9 56 C19 60 28 57 34 54Z M68 48 C79 44 88 49 91 56 C81 60 72 57 66 54Z" fill="${c.face}"/>
    <path d="M50 34 C63 34 69 46 67 61 C65 77 58 88 50 88 C42 88 35 77 33 61 C31 46 37 34 50 34Z" fill="${c.face}"/>
    <g fill="${c.wool}"><circle cx="43" cy="37" r="7"/><circle cx="57" cy="37" r="7"/><circle cx="50" cy="33" r="8"/></g>
    <path d="M38 56 Q43 51 48 57 Q43 60 38 56Z M62 56 Q57 51 52 57 Q57 60 62 56Z" fill="${c.eye}"/>
    <path d="M45 76 Q50 80 55 76" stroke="${c.eye}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </g>`
}

// boar in a 60x40 box
export function boar(ink, eye) {
  return `<g fill="${ink}">
    <path d="M8 22 C8 14 16 10 28 10 C38 10 44 12 48 16 L55.5 18.5 L55.5 23.5 L50 24 C48 28 44 30 42 30 L42 36.5 L38.2 36.5 L37 30.5 L21 30.5 L19.6 36.5 L15.6 36.5 L14.5 29 C10.5 28 8 25.8 8 22Z"/>
    <path d="M43 12.5 L46.5 5.5 L49 14.5Z"/>
    <path d="M8.5 20 C4 18.5 4 13.5 7.5 14.6" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
  </g><circle cx="49.5" cy="18" r="1.3" fill="${eye}"/>`
}

// iron bracket: wall plate left, arm along the top, a scrolled brace, two rings
function bracket(iron, hangX = [44, 92]) {
  return `<g stroke="${iron}" fill="none" stroke-linecap="round">
    <rect x="4" y="6" width="7" height="36" rx="1.5" fill="${iron}" stroke="none"/>
    <path d="M11 14 H110" stroke-width="3.6"/>
    <path d="M110 14 c5 0 7 -6 2 -8 c-3 -1 -5 2 -3 4" stroke-width="2.4"/>
    <path d="M11 36 C26 36 34 26 40 18 C44 14 50 14 56 14" stroke-width="3"/>
    <path d="M40 20 c8 -2 10 6 4 8 c-4 1 -6 -3 -3 -5" stroke-width="2.2"/>
    <path d="M60 14 c4 -7 14 -7 16 0" stroke-width="2"/>
    <path d="M80 14 c2 -5 8 -5 10 0" stroke-width="2"/>
    ${hangX.map((x) => `<circle cx="${x}" cy="19" r="3" stroke-width="2"/><path d="M${x} 22 V30" stroke-width="2"/>`).join('')}
  </g>`
}

const BOARDS = {
  rect: (c) => `<path d="M30 34 C30 30 33 30 36 30 H100 C103 30 106 30 106 34 V108 C106 112 103 114 100 114 H36 C33 114 30 112 30 108Z" fill="${c.board}"/>
    <path d="M35 36 H101 V108 H35Z" fill="none" stroke="${c.trim}" stroke-width="1.8"/>`,
  oval: (c) => `<ellipse cx="68" cy="72" rx="40" ry="40" fill="${c.board}"/><ellipse cx="68" cy="72" rx="34" ry="34" fill="none" stroke="${c.trim}" stroke-width="1.8"/>`,
  shield: (c) => `<path d="M28 32 H108 V72 C108 96 90 110 68 118 C46 110 28 96 28 72Z" fill="${c.board}"/>
    <path d="M34 37 H102 V72 C102 92 87 104 68 111 C49 104 34 92 34 72Z" fill="none" stroke="${c.trim}" stroke-width="1.8"/>`,
  ring: (c) => `<circle cx="68" cy="72" r="40" fill="none" stroke="${c.iron}" stroke-width="3.4"/>
    <circle cx="68" cy="72" r="34" fill="none" stroke="${c.iron}" stroke-width="1.4"/>
    <path d="M68 32 v-4 M68 112 v4 M28 72 h-4 M108 72 h4" stroke="${c.iron}" stroke-width="3" stroke-linecap="round"/>`,
}

// what goes on the board, placed around the board centre (68,72)
const FIGURES = {
  sheep: (c) => `<g transform="translate(40 42) scale(.56)">${sheep(c)}</g>`,
  sheepCard: (c) => `<g transform="translate(78 34) rotate(18)"><rect width="18" height="27" rx="2" fill="${c.card}" stroke="${c.face}" stroke-width="1.2"/><g transform="translate(2.5 6) scale(.32)">${SUITS.herz.svg}</g></g>
    <g transform="translate(38 44) scale(.58)">${sheep(c)}</g>`,
  sau: (c) => `<g transform="translate(38 48) scale(1)">${boar(c.face, c.board)}</g><g transform="translate(60 88) scale(.4)">${SUITS.eichel.svg}</g>`,
  sauIron: (c) => `<g transform="translate(37 52) scale(1.03)">${boar(c.iron, 'transparent')}</g>`,
  sheepIron: (c) => `<g transform="translate(43 46) scale(.5)">${sheep({ wool: c.iron, face: c.iron, eye: c.eyeCut })}</g>`,
}

export const SIGNS = {
  'rect-sheep': { name: 'Board with sheep', board: 'rect', fig: 'sheepCard' },
  'oval-sau': { name: 'Round board with Sau', board: 'oval', fig: 'sau' },
  'shield-sheep': { name: 'Shield with sheep', board: 'shield', fig: 'sheep' },
  'iron-sheep': { name: 'Iron ring, sheep', board: 'ring', fig: 'sheepIron' },
  'iron-sau': { name: 'Iron ring, Sau', board: 'ring', fig: 'sauIron' },
}

export const PAL = {
  night: { iron: '#8a9ab8', board: '#efe6d2', trim: '#c9a24a', wool: '#f7f0df', face: '#222a38', eye: '#efe6d2', card: '#fff8e8', eyeCut: '#1a2233' },
  wood: { iron: '#c39a55', board: '#efe6d2', trim: '#a8783f', wool: '#f7f0df', face: '#222a38', eye: '#efe6d2', card: '#fff8e8', eyeCut: '#3a2a20' },
  cream: { iron: '#222a38', board: '#fff8e8', trim: '#8a6a4a', wool: '#b8c2d6', face: '#222a38', eye: '#efe6d2', card: '#fff8e8', eyeCut: '#efe6d2' },
}

/** Full sign with bracket. */
export function sign(id, c = PAL.night, cls = '') {
  const s = SIGNS[id]
  return `<svg class="${cls}" viewBox="0 0 120 122" aria-hidden="true">${bracket(c.iron)}${BOARDS[s.board](c)}${FIGURES[s.fig](c)}</svg>`
}

/** Board only, for small sizes (dial slot, favicon). */
export function badge(id, c = PAL.night, cls = '') {
  const s = SIGNS[id]
  return `<svg class="${cls}" viewBox="24 26 88 94" aria-hidden="true">${BOARDS[s.board](c)}${FIGURES[s.fig](c)}</svg>`
}
