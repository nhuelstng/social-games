// One frozen game moment, shared by all table drafts so only the look differs.
// Trick 3 of a Sauspiel: Mara called the Gras-Sau. Mara led Eichel-König,
// Vroni and Sepp followed, now it's you. You must follow Eichel.
import { card, back, suit, CARD_CSS } from './cards.js'

const TOKEN = {
  sepp: `<path d="M2 20 L11 3 L20 20Z" fill="#e07a4f"/>`,
  mara: `<path d="M11 2 L13.5 8.5 L20 9 L15 13.5 L16.5 20 L11 16.5 L5.5 20 L7 13.5 L2 9 L8.5 8.5Z" fill="#c9a24a"/>`,
  vroni: `<path d="M11 2 C18 7 18 15 11 20 C4 15 4 7 11 2Z" fill="#6f8a6b"/>`,
  you: `<path d="M4 20 V10 L11 3 L18 10 V20Z" fill="#8a6a4a"/>`,
}
const tok = (k) => `<svg class="tok" viewBox="0 0 22 22" aria-hidden="true">${TOKEN[k]}</svg>`

function seat(pos, key, name, cards, tricks, extra = '') {
  const backs = Array.from({ length: cards }, () => back()).join('')
  return `<div class="seat ${pos}">
    <div class="backs">${backs}</div>
    <div class="tag">${tok(key)}<b>${name}</b>${extra}</div>
    <div class="tricks">${tricks ? `${tricks} ${tricks === 1 ? 'trick' : 'tricks'}` : 'no tricks'}</div>
  </div>`
}

export function renderTable(root, { title = 'Schafkopf', top = '' } = {}) {
  const hand = [
    card('eichel', 'O', { trump: true, dim: true }),
    card('herz', 'U', { trump: true, dim: true }),
    card('herz', 'K', { trump: true, dim: true }),
    card('eichel', '10', { lift: true }),
    card('eichel', '8', { lift: true }),
    card('gras', '9', { dim: true }),
  ]
  root.innerHTML = `
  <header class="bar">
    <a class="back-link" href="./">&larr; Leave table</a>
    <span class="game-no">Game 4</span>
  </header>
  ${top}
  <section class="table">
    <div class="surface"></div>
    ${seat('top', 'mara', 'Mara', 5, 1, `<span class="role">player</span>`)}
    ${seat('left', 'sepp', 'Sepp', 5, 1)}
    ${seat('right', 'vroni', 'Vroni', 5, 0)}
    <div class="trick">
      ${card('eichel', 'K', { cls: 't-top' })}
      ${card('eichel', '9', { cls: 't-right' })}
      ${card('eichel', 'A', { cls: 't-left' })}
      <div class="t-bottom slot"></div>
    </div>
    <div class="call">${suit('gras', 22)}<span><b>Mara</b> calls the <b>Gras-Sau</b></span></div>
  </section>
  <section class="me">
    <p class="turn"><b>Your turn.</b> Follow suit: ${suit('eichel', 16)} Eichel</p>
    <div class="hand">${hand.join('')}</div>
  </section>`
  document.head.insertAdjacentHTML('beforeend', `<style>${CARD_CSS}${LAYOUT_CSS}</style>`)
}

const LAYOUT_CSS = `
.app { position: relative; min-height: 100dvh; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(18px + env(safe-area-inset-bottom, 0px)); isolation: isolate; }
.bar { display: flex; justify-content: space-between; align-items: center; font-size: 15px; }
.back-link { color: var(--soft); text-decoration: none; }
.game-no { font: 700 20px var(--serif); color: var(--moon); }
.table { position: relative; flex: 1; min-height: 440px; margin: 8px 0 0; }
.surface { position: absolute; inset: 0; }
.seat { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 4px; z-index: 2; }
.seat .backs { display: flex; }
.seat .backs .card { --w: 26px; box-shadow: 1px 2px 0 rgba(0,0,0,.35); }
.seat .backs .card + .card { margin-left: -16px; }
.seat .tag { display: flex; align-items: center; gap: 6px; font-size: 15px; padding: 3px 10px 3px 7px; }
.seat .tag b { font-weight: 700; }
.seat .tok { width: 16px; height: 16px; }
.seat .role { font: italic 500 14px var(--serif); color: var(--ember); }
.seat .tricks { font-size: 13px; color: var(--muted); }
.seat.top { top: 12px; left: 50%; transform: translateX(-50%); }
.seat.left { left: 2px; top: 46%; transform: translateY(-50%); }
.seat.right { right: 2px; top: 46%; transform: translateY(-50%); }
.seat.left .backs, .seat.right .backs { transform: rotate(90deg); margin: 14px 0; }
.trick { position: absolute; left: 50%; top: 50%; width: 190px; height: 200px; transform: translate(-50%, -50%); }
.trick > * { position: absolute; --w: 66px; }
.trick .t-top { left: 62px; top: 0; transform: rotate(-4deg); }
.trick .t-right { right: 0; top: 40px; transform: rotate(8deg); }
.trick .t-left { left: 0; top: 46px; transform: rotate(-9deg); }
.trick .slot { width: 66px; aspect-ratio: 5/8; left: 62px; bottom: -14px; border: 2px dashed rgba(239,230,210,.35); border-radius: 6px; }
.call { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); white-space: nowrap; z-index: 3; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 7px 16px;
  font-size: 15px; background: var(--paper); color: var(--paper-ink); box-shadow: 2px 4px 0 rgba(0,0,0,.35);
  clip-path: polygon(0 6%, 50% 0, 100% 5%, 99% 95%, 50% 100%, 1% 96%); }
.call b { font-weight: 700; }
.me { margin-top: 10px; padding-bottom: 26px; }
.turn { text-align: center; font-size: 15px; color: var(--soft); margin-bottom: 22px; display: flex; gap: 6px; justify-content: center; align-items: center; }
.turn b { color: var(--moon); }
.hand { display: flex; justify-content: center; padding: 0 4px; }
.hand .card { --w: 74px; }
.hand .card + .card { margin-left: -18px; }
.hand .card:nth-child(1) { transform: rotate(-9deg) translateY(10px); }
.hand .card:nth-child(2) { transform: rotate(-5deg) translateY(4px); }
.hand .card:nth-child(3) { transform: rotate(-2deg) translateY(1px); }
.hand .card:nth-child(4) { transform: rotate(1deg) translateY(-16px); }
.hand .card:nth-child(5) { transform: rotate(4deg) translateY(-14px); }
.hand .card:nth-child(6) { transform: rotate(8deg) translateY(8px); }
`
