// Round 2: Wirtsstube table, phone first, with a real desktop layout.
// Same frozen moment as round 1: trick 3 of a Sauspiel, Mara called the
// Gras-Sau, Mara led Eichel-König, Vroni and Sepp followed, now it's you.
import { card, back, suit, CARD_CSS } from './cards.js'
import { sign, PAL } from './signs.js'

const TOKEN = {
  sepp: `<path d="M2 20 L11 3 L20 20Z" fill="#e07a4f"/>`,
  mara: `<path d="M11 2 L13.5 8.5 L20 9 L15 13.5 L16.5 20 L11 16.5 L5.5 20 L7 13.5 L2 9 L8.5 8.5Z" fill="#c9a24a"/>`,
  vroni: `<path d="M11 2 C18 7 18 15 11 20 C4 15 4 7 11 2Z" fill="#6f8a6b"/>`,
  you: `<path d="M4 20 V10 L11 3 L18 10 V20Z" fill="#8a6a4a"/>`,
}
const tok = (k) => `<svg class="tok" viewBox="0 0 22 22" aria-hidden="true">${TOKEN[k]}</svg>`
const strokes = (n) => (n ? '<i></i>'.repeat(n) : '<span class="none">–</span>')

// ---------- wall decor ----------
export const DECOR = {
  sign: () => `<div class="w sign-hang">${sign('rect-sheep', PAL.wood)}</div>`,
  window: () => `<div class="w"><svg viewBox="0 0 70 84" width="70" height="84"><rect x="3" y="3" width="64" height="74" fill="#1a2233"/>
    <circle cx="48" cy="22" r="9" fill="#f1e3c0"/><circle cx="16" cy="14" r="1.1" fill="#f1e3c0"/><circle cx="24" cy="60" r="1.1" fill="#f1e3c0"/>
    <path d="M3 3h64v74H3z M35 3v74 M3 40h64" fill="none" stroke="#5e422d" stroke-width="5"/>
    <path d="M0 76 h70 v7 h-70z" fill="#6b4c34"/><path d="M8 76 c0 -6 4 -10 6 -10 c2 0 6 4 6 10z M50 76 c0 -5 3 -8 5 -8 c2 0 5 3 5 8z" fill="#c8463c"/></svg></div>`,
  stove: () => `<div class="w"><svg viewBox="0 0 108 96" width="108" height="96"><rect width="108" height="96" fill="#2f4a3e"/>
    <g fill="#3d5a4c" stroke="#25392f" stroke-width="2">${[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => `<rect x="${4 + c * 34}" y="${4 + r * 30}" width="32" height="27" rx="3"/>`)).join('')}</g>
    <g fill="#5d7a6a">${[0, 1].flatMap((r) => [0, 1, 2].map((c) => `<circle cx="${20 + c * 34}" cy="${17 + r * 30}" r="4"/>`)).join('')}</g></svg></div>`,
  antlers: () => `<div class="w"><svg viewBox="0 0 64 60" width="64" height="60"><g fill="#6b4c34">
    <path d="M22 44 h20 v14 h-20z" fill="#5a3f2b"/><ellipse cx="32" cy="40" rx="9" ry="12"/>
    <path d="M26 32 C16 26 10 14 12 2 L15 2 C15 10 18 18 24 22 C22 14 22 8 24 4 L27 5 C26 12 27 20 30 27Z"/>
    <path d="M38 32 C48 26 54 14 52 2 L49 2 C49 10 46 18 40 22 C42 14 42 8 40 4 L37 5 C38 12 37 20 34 27Z"/>
    <path d="M16 14 L6 12 L7 9 L17 11Z M48 14 L58 12 L57 9 L47 11Z"/></g></svg></div>`,
  shelf: () => `<div class="w"><svg viewBox="0 0 150 70" width="150" height="70">
    ${[10, 44, 78, 112].map((x, i) => `<g transform="translate(${x} ${i % 2 ? 10 : 8})"><path d="M2 8 C2 4 26 4 26 8 V50 C26 54 2 54 2 50Z" fill="${i % 2 ? '#8a9ab8' : '#b9b1a0'}"/>
      <path d="M26 16 c9 0 9 24 0 24" stroke="${i % 2 ? '#8a9ab8' : '#b9b1a0'}" stroke-width="4" fill="none"/><path d="M5 14 h18" stroke="#222a38" stroke-width="1.2" opacity=".4"/></g>`).join('')}
    <path d="M0 60 h150 v6 h-150z" fill="#6b4c34"/><path d="M10 66 l6 6 h-4z M134 66 l6 6 h-4z" fill="#5a3f2b"/></svg></div>`,
  clock: () => `<div class="w"><svg viewBox="0 0 50 92" width="50" height="92"><path d="M4 26 L25 6 L46 26 V64 H4Z" fill="#5a3f2b"/>
    <circle cx="25" cy="38" r="13" fill="#efe6d2"/><path d="M25 38 V29 M25 38 L31 41" stroke="#222a38" stroke-width="2" stroke-linecap="round"/>
    <path d="M18 64 v18 M32 64 v12" stroke="#c9a24a" stroke-width="1.4"/><circle cx="18" cy="86" r="4" fill="#c9a24a"/><circle cx="32" cy="80" r="4" fill="#c9a24a"/></svg></div>`,
  slateMini: () => `<div class="w mob"><svg viewBox="0 0 112 78" width="112" height="78"><rect width="112" height="78" rx="3" fill="#6b4c34"/><rect x="5" y="5" width="102" height="68" fill="#26302e"/>
    <g font-family="Karla, sans-serif" font-size="11" fill="#e8e3d6"><text x="12" y="21">Sepp</text><text x="12" y="36">Mara</text><text x="12" y="51">Vroni</text><text x="12" y="66">You</text>
    <g text-anchor="end"><text x="98" y="21">+40</text><text x="98" y="36">−10</text><text x="98" y="51">−20</text><text x="98" y="66">−10</text></g></g></svg></div>`,
}

function seat(pos, key, name, cards, tricks, extra = '') {
  return `<div class="seat ${pos}">
    <div class="backs">${Array.from({ length: cards }, () => back()).join('')}</div>
    <div class="tag">${tok(key)}<b>${name}</b>${extra}<span class="st" title="tricks">${strokes(tricks)}</span></div>
    <div class="tricks">${tricks ? `${tricks} ${tricks === 1 ? 'trick' : 'tricks'}` : 'no tricks'}</div>
  </div>`
}

const SLATE = `<aside class="side slate">
  <h3>Tafel</h3>
  <table>
    <tr><th></th><th>Sepp</th><th>Mara</th><th>Vroni</th><th>You</th></tr>
    <tr><td>Sauspiel</td><td>+10</td><td>+10</td><td>−10</td><td>−10</td></tr>
    <tr><td>Wenz</td><td>+60</td><td>−20</td><td>−20</td><td>−20</td></tr>
    <tr><td>Sauspiel</td><td>−30</td><td>+30</td><td>−30</td><td>+30</td></tr>
    <tr class="sum"><td></td><td>+40</td><td>+20</td><td>−60</td><td>0</td></tr>
  </table>
  <p class="chalk">Game 4 · dealer Vroni</p>
</aside>`

const NOTE = `<aside class="side note">
  <h3>Sauspiel</h3>
  <p class="called">${suit('gras', 18)} Mara calls the Gras-Sau.<br/><span>Her partner is still secret.</span></p>
  <dl><dt>Trick</dt><dd>3 of 8</dd><dt>Mara</dt><dd>1 trick</dd><dt>Sepp</dt><dd>1 trick</dd></dl>
  <h4>Last trick, won by Sepp</h4>
  <div class="last">${card('herz', '7')}${card('schellen', 'U', { trump: true })}${card('herz', 'A')}${card('herz', '9')}</div>
  <div class="note-actions"><button>Rules</button><button>Sort hand</button></div>
</aside>`

export function renderTable(root, { wall = [], wallDesk = [] } = {}) {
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
  <div class="wall" aria-hidden="true">
    ${wall.map((k) => DECOR[k]()).join('')}
    ${wallDesk.map((k) => DECOR[k]().replace('class="w', 'class="w desk')).join('')}
  </div>
  ${SLATE}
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
  ${NOTE}
  <section class="me">
    <p class="turn"><b>Your turn.</b> Follow suit: ${suit('eichel', 16)} Eichel</p>
    <div class="hand">${hand.join('')}</div>
  </section>`
  document.head.insertAdjacentHTML('beforeend', `<style>${CARD_CSS}${LAYOUT_CSS}</style>`)
}

const LAYOUT_CSS = `
:root { --moon: #f1e3c0; --ember: #e07a4f; --paper: #efe6d2; --paper-ink: #222a38;
  --serif: 'Cormorant Garamond', Georgia, serif; --sans: Karla, system-ui, sans-serif; }
* { box-sizing: border-box; margin: 0; }
body { color: var(--paper); font-family: var(--sans); -webkit-font-smoothing: antialiased; }
.app { --tw: 66px; --hw: 74px; --bw: 26px;
  position: relative; min-height: 100dvh; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(18px + env(safe-area-inset-bottom, 0px)); isolation: isolate; overflow: hidden; }
.bar { display: flex; justify-content: space-between; align-items: center; font-size: 15px; position: relative; z-index: 2; }
.back-link { color: var(--soft); text-decoration: none; }
.game-no { font: 700 20px var(--serif); color: var(--moon); }

.wall { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; margin: 2px -2px 0; height: 100px; }
.wall .w { flex: none; display: flex; align-items: flex-end; }
.wall .desk { display: none; }
.wall .sign-hang { align-self: flex-start; margin-left: -18px; }
.wall .sign-hang svg { width: 92px; height: 94px; transform-origin: 10% 12%; animation: sway 6s ease-in-out infinite; }
@keyframes sway { 50% { transform: rotate(1.6deg); } }
@media (prefers-reduced-motion: reduce) { .wall .sign-hang svg { animation: none; } }

.side { display: none; }
.table { position: relative; flex: 1; min-height: 440px; margin-top: 8px; }
.surface { position: absolute; inset: 0; }
.seat { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 4px; z-index: 2; }
.seat .backs { display: flex; }
.seat .backs .card { --w: var(--bw); box-shadow: 1px 2px 0 rgba(0,0,0,.35); }
.seat .backs .card + .card { margin-left: calc(var(--bw) * -.6); }
.seat .tag { display: flex; align-items: center; gap: 6px; font-size: 15px; padding: 3px 10px 3px 7px; }
.seat .tag b { font-weight: 700; }
.seat .tok { width: 16px; height: 16px; }
.seat .role { font: italic 500 14px var(--serif); color: var(--ember); }
.seat .tricks { font-size: 13px; }
.seat .tag .st { display: none; }
.seat.top { top: 12px; left: 50%; transform: translateX(-50%); }
.seat.left { left: 2px; top: 46%; transform: translateY(-50%); }
.seat.right { right: 2px; top: 46%; transform: translateY(-50%); }
.seat.left .backs, .seat.right .backs { transform: rotate(90deg); margin: calc(var(--bw) * .55) 0; }
.trick { position: absolute; left: 50%; top: 50%; width: calc(var(--tw) * 2.9); height: calc(var(--tw) * 3.05); transform: translate(-50%, -50%); }
.trick > * { position: absolute; --w: var(--tw); }
.trick .t-top { left: calc(var(--tw) * .94); top: 0; transform: rotate(-4deg); }
.trick .t-right { right: 0; top: calc(var(--tw) * .6); transform: rotate(8deg); }
.trick .t-left { left: 0; top: calc(var(--tw) * .7); transform: rotate(-9deg); }
.trick .slot { width: var(--tw); aspect-ratio: 5/8; left: calc(var(--tw) * .94); bottom: calc(var(--tw) * -.2); border: 2px dashed rgba(239,230,210,.4); border-radius: 6px; }
.call { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); white-space: nowrap; z-index: 3;
  display: flex; align-items: center; gap: 8px; padding: 7px 16px; font-size: 15px;
  background: #f4ecd8; color: var(--paper-ink); box-shadow: 2px 4px 0 rgba(0,0,0,.35);
  clip-path: polygon(0 6%, 50% 0, 100% 5%, 99% 95%, 50% 100%, 1% 96%); }
.call b { font-weight: 700; }
.me { margin-top: 10px; padding-bottom: 26px; }
.turn { text-align: center; font-size: 15px; color: var(--soft); margin-bottom: 22px; display: flex; gap: 6px; justify-content: center; align-items: center; }
.turn b { color: var(--moon); }
.hand { display: flex; justify-content: center; padding: 0 4px; }
.hand .card { --w: var(--hw); }
.hand .card + .card { margin-left: calc(var(--hw) * -.24); }
.hand .card:nth-child(1) { transform: rotate(-9deg) translateY(10px); }
.hand .card:nth-child(2) { transform: rotate(-5deg) translateY(4px); }
.hand .card:nth-child(3) { transform: rotate(-2deg) translateY(1px); }
.hand .card:nth-child(4) { transform: rotate(1deg) translateY(-16px); }
.hand .card:nth-child(5) { transform: rotate(4deg) translateY(-14px); }
.hand .card:nth-child(6) { transform: rotate(8deg) translateY(8px); }

/* ---------- desktop: the room opens up, score slate left, game note right ---------- */
@media (min-width: 900px) {
  .app { --rail: 178px; --tw: 80px; --hw: 100px; --bw: 32px; max-width: none; padding: 18px 28px 22px;
    display: grid; column-gap: 28px; align-items: start;
    grid-template-columns: minmax(230px, 1fr) minmax(600px, 780px) minmax(230px, 1fr);
    grid-template-rows: auto 132px 1fr auto;
    grid-template-areas: "bar bar bar" "wall wall wall" "slate table note" "slate me note"; }
  .bar { grid-area: bar; font-size: 16px; } .game-no { font-size: 24px; }
  .wall { grid-area: wall; height: 132px; justify-content: space-around; margin: 0; }
  .wall .desk { display: flex; } .wall .mob { display: none; }
  .wall .sign-hang { margin-left: 0; } .wall .sign-hang svg { width: 126px; height: 128px; }
  .table { grid-area: table; align-self: stretch; min-height: clamp(420px, calc(100dvh - 400px), 640px); margin-top: 14px; }
  .wall .w:not(.sign-hang) svg { transform: scale(1.3); transform-origin: 50% 100%; }
  .me { grid-area: me; } .hand .card:hover:not(.dim) { transform: translateY(-26px) !important; }
  .seat .tag { font-size: 17px; } .seat .tok { width: 19px; height: 19px; } .seat .tricks { font-size: 14px; }
  .call { font-size: 17px; bottom: 22px; }
  .trick { top: 53%; }
  .seat.top { top: 10px; flex-direction: row; gap: 10px; }
  .turn { font-size: 17px; margin-bottom: 26px; }
  .side { display: block; margin-top: 14px; position: relative; z-index: 1; }
  .slate { grid-area: slate; justify-self: end; width: 100%; max-width: 300px; background: #26302e; color: #e8e3d6;
    border: 9px solid #6b4c34; box-shadow: 3px 6px 0 rgba(0,0,0,.35); padding: 14px 14px 12px; }
  .slate h3 { font: 700 24px var(--serif); margin-bottom: 6px; color: #f4efe2; }
  .slate table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .slate th { font-weight: 600; text-align: right; padding: 2px 0 6px; color: #c9c4b6; }
  .slate td { text-align: right; padding: 3px 0; font-variant-numeric: tabular-nums; }
  .slate td:first-child { text-align: left; color: #c9c4b6; }
  .slate tr.sum td { border-top: 1.5px solid rgba(232,227,214,.6); font-weight: 700; padding-top: 6px; }
  .slate .chalk { margin-top: 10px; font-size: 13px; color: #a9b0a8; }
  .note { grid-area: note; justify-self: start; width: 100%; max-width: 300px; background: var(--paper); color: var(--paper-ink);
    padding: 16px 16px 14px; box-shadow: 3px 6px 0 rgba(0,0,0,.35); transform: rotate(1deg);
    clip-path: polygon(0 1%, 30% 0, 100% 1.2%, 99.4% 99%, 60% 100%, .4% 99.4%); }
  .note h3 { font: 700 26px var(--serif); }
  .note .called { display: block; font-size: 15px; margin: 4px 0 10px; }
  .note .called .suit { vertical-align: -3px; }
  .note .called span { color: #6b6457; font-size: 14px; }
  .note dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; font-size: 14px; border-top: 1px solid #d8ccb2; padding-top: 8px; }
  .note dt { color: #6b6457; } .note dd { margin: 0; font-weight: 600; }
  .note h4 { font: 600 14px var(--sans); color: #6b6457; margin: 12px 0 6px; }
  .note .last { display: flex; } .note .last .card { --w: 50px; box-shadow: 1px 2px 0 rgba(0,0,0,.25); }
  .note .last .card + .card { margin-left: -14px; }
  .note-actions { display: flex; gap: 8px; margin-top: 14px; }
  .note-actions button { flex: 1; border: 0; background: #e3d8bf; padding: 7px; font-size: 14px; color: var(--paper-ink); }
}
@media (min-width: 900px) and (max-width: 1180px) {
  .app { grid-template-columns: 0 1fr 260px; grid-template-areas: "bar bar bar" "wall wall wall" "table table note" "me me note"; }
  .slate { display: none; }
}
`
