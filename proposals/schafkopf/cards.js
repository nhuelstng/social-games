// Shared cut-paper card art for the Schafkopf drafts.
// Bavarian suits (Eichel, Gras, Herz, Schellen) drawn as simple paper shapes.
// card(suit, rank, opts) returns an HTML string.

const INK = '#222a38'

export const SUITS = {
  eichel: {
    name: 'Eichel',
    svg: `<path d="M19 1h2.4v6h-2.4z" fill="#4a3826"/>
      <path d="M11.5 17 C11.5 29 16 37.5 20.2 37.5 C24.4 37.5 28.8 29 28.8 17Z" fill="#c9923f"/>
      <path d="M15 20 C15.5 27 17.5 32 20 34" stroke="#e7b96a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M7.5 18 C7.5 9 13.5 5.5 20.2 5.5 C26.9 5.5 32.8 9 32.8 18 C28 19.6 12.4 19.6 7.5 18Z" fill="#6b4f35"/>
      <path d="M11 13h18M10 16h20M13 10h14" stroke="#8a6a4a" stroke-width="1" stroke-dasharray="1.6 1.6"/>`,
  },
  gras: {
    name: 'Gras',
    svg: `<path d="M19.2 31h1.8v8h-1.8z" fill="#3f5a3c"/>
      <path d="M20 2 C27 7 36 14 34 24 C32.5 31 25 31.5 20 34 C15 31.5 7.5 31 6 24 C4 14 13 7 20 2Z" fill="#6f8a6b"/>
      <path d="M20 6 V32 M20 14 L27 10 M20 14 L13 10 M20 21 L29 17 M20 21 L11 17 M20 27 L27 24 M20 27 L13 24" stroke="#4f6a4c" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  },
  herz: {
    name: 'Herz',
    svg: `<path d="M20 36 C8 27 2.5 19.5 2.5 12.5 C2.5 6.5 7 3 12 3 C16 3 18.8 5.5 20 8.8 C21.2 5.5 24 3 28 3 C33 3 37.5 6.5 37.5 12.5 C37.5 19.5 32 27 20 36Z" fill="#c8463c"/>
      <path d="M9 9 C10.5 7 13 6.5 14.5 7" stroke="#e57a6c" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  },
  schellen: {
    name: 'Schellen',
    svg: `<circle cx="20" cy="4.5" r="3" fill="none" stroke="#8a6a3a" stroke-width="2"/>
      <circle cx="20" cy="21" r="14" fill="#d9a441"/>
      <path d="M6.6 17.5 H33.4 V22 H6.6Z" fill="#b8402f"/>
      <path d="M12 28.5 C15 30.5 25 30.5 28 28.5" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <circle cx="20" cy="31" r="1.6" fill="${INK}"/>
      <path d="M11 12 C13 9.5 16 8.5 18 8.5" stroke="#f0c977" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  },
}

export const suit = (s, size = 22) =>
  `<svg class="suit" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${SUITS[s].svg}</svg>`

// The boar on the Sau (ace).
const BOAR = `<g fill="${INK}">
  <path d="M8 22 C8 14 16 10 28 10 C38 10 44 12 48 16 L55.5 18.5 L55.5 23.5 L50 24 C48 28 44 30 42 30 L42 36.5 L38.2 36.5 L37 30.5 L21 30.5 L19.6 36.5 L15.6 36.5 L14.5 29 C10.5 28 8 25.8 8 22Z"/>
  <path d="M43 12.5 L46.5 5.5 L49 14.5Z"/>
  <path d="M8.5 20 C4 18.5 4 13.5 7.5 14.6" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
</g><circle cx="49.5" cy="18" r="1.3" fill="#efe6d2"/>`

// Figures: a cut-paper bust. Ober holds the suit high, Unter low, König is crowned.
function figure(s, rank) {
  const body = `<path d="M14 58 C14 46 20 41 30 41 C40 41 46 46 46 58Z" fill="${INK}"/>
    <circle cx="30" cy="32" r="8" fill="${INK}"/>`
  const hat =
    rank === 'K'
      ? `<path d="M21.5 25 L22.5 17 L26 21 L30 15 L34 21 L37.5 17 L38.5 25Z" fill="#c9a24a"/>`
      : rank === 'O'
        ? `<path d="M20 26 C22 20 38 20 40 26Z" fill="${INK}"/><path d="M36 22 C40 15 44 14 46 13" stroke="#e07a4f" stroke-width="2" fill="none" stroke-linecap="round"/>`
        : `<path d="M22.5 27 C23 21 37 21 37.5 27Z" fill="${INK}"/>`
  const sym =
    rank === 'O'
      ? `<g transform="translate(21 -1) scale(.45)">${SUITS[s].svg}</g>`
      : rank === 'U'
        ? `<g transform="translate(21 41) scale(.45)">${SUITS[s].svg}</g>`
        : `<g transform="translate(40 36) scale(.36)">${SUITS[s].svg}</g>`
  return `<svg class="fig" viewBox="0 0 60 60" aria-hidden="true">${body}${hat}${sym}</svg>`
}

const LABEL = { O: 'O', U: 'U', K: 'K', A: 'A', 10: '10', 9: '9', 8: '8', 7: '7' }

/** @param opts {trump?:boolean, dim?:boolean, lift?:boolean, cls?:string, style?:string} */
export function card(s, rank, opts = {}) {
  let center
  if (rank === 'O' || rank === 'U' || rank === 'K') center = figure(s, rank)
  else if (rank === 'A')
    center = `<div class="sau"><svg viewBox="0 0 60 40" aria-hidden="true">${BOAR}</svg>${suit(s, 20)}</div>`
  else {
    const n = Number(rank)
    center = `<div class="pips n${n}">${Array.from({ length: n === 10 ? 4 : n === 9 ? 3 : n === 8 ? 2 : 1 }, () => suit(s, 18)).join('')}</div>`
  }
  const cls = ['card', s, opts.trump && 'trump', opts.dim && 'dim', opts.lift && 'lift', opts.cls].filter(Boolean).join(' ')
  return `<div class="${cls}" style="${opts.style || ''}" aria-label="${SUITS[s].name} ${rank}">
    <span class="idx"><b>${LABEL[rank]}</b>${suit(s, 12)}</span>
    <div class="face">${center}</div>
  </div>`
}

/** Card back: blue-and-white diamonds cut from paper. */
export function back(opts = {}) {
  return `<div class="card back ${opts.cls || ''}" style="${opts.style || ''}"><span></span></div>`
}

// Base CSS for cards. Drafts restyle via custom properties.
export const CARD_CSS = `
.card { --w: 62px; --cream: #efe6d2; --edge: rgba(0,0,0,.4);
  position: relative; width: var(--w); aspect-ratio: 5/8; flex: none;
  background: var(--cream); color: #222a38; border-radius: 5px;
  box-shadow: 2px 4px 0 var(--edge);
  font-variant-numeric: lining-nums;
  transition: transform .2s, filter .2s; }
.card .idx { position: absolute; left: 5px; top: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; }
.card .idx b { font: 700 calc(var(--w) * .22)/1 var(--sans, sans-serif); letter-spacing: -.04em; margin-bottom: 1px; }
.card .face { position: absolute; inset: 22% 8% 6%; display: flex; align-items: center; justify-content: center; }
.card .fig { width: 100%; }
.card .sau { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 100%; }
.card .sau svg:first-child { width: 92%; }
.card .pips .suit { width: calc(var(--w) * .29); height: auto; }
.card .idx .suit { width: calc(var(--w) * .18); height: auto; }
.card .sau .suit { width: calc(var(--w) * .32); height: auto; }
.card .pips { display: grid; grid-template-columns: repeat(2, auto); gap: 2px 4px; place-items: center; }
.card .pips.n7 { grid-template-columns: auto; }
.card .pips.n7 .suit { width: calc(var(--w) * .48); }
.card.trump::after { content: ''; position: absolute; inset: 0; border-radius: 5px; box-shadow: inset 0 0 0 2.5px #e07a4f; }
.card.dim { filter: brightness(.55) saturate(.6); }
.card.lift { transform: translateY(-14px); }
.card.back { background:
    repeating-linear-gradient(60deg, transparent 0 7px, rgba(239,230,210,.28) 7px 8px),
    repeating-linear-gradient(-60deg, transparent 0 7px, rgba(239,230,210,.28) 7px 8px),
    conic-gradient(from 30deg, #3f5275 0 60deg, #2f3e5e 0 180deg, #3f5275 0 240deg, #2f3e5e 0) 0 0/16px 27.7px; }
.card.back span { position: absolute; inset: 4px; border: 1.5px solid rgba(239,230,210,.5); border-radius: 3px; }
`
