// Cut-paper pictures for Wolpertinger: the beast itself, the villagers, the houses.
// All built from constant strings, so there is nothing to download.
import type { Role } from '../../game/wolpertinger/game'

const f = (n: number) => +n.toFixed(1)

/** A horn, tine or feather: thick where it starts, bent over `c`, pointed at the end. */
function horn(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number) {
  const left: string[] = []
  const right: string[] = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    const x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1
    const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx)
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy)
    const l = Math.hypot(dx, dy) || 1
    const h = (w / 2) * (1 - t ** 1.7)
    left.push(`${f(x - (dy / l) * h)} ${f(y + (dx / l) * h)}`)
    right.unshift(`${f(x + (dy / l) * h)} ${f(y - (dx / l) * h)}`)
  }
  return `M${left.join('L')}L${right.join('L')}Z`
}

const both = (half: string) => `${half}<g transform="translate(400 0) scale(-1 1)">${half}</g>`

const ANTLER = [
  horn(238, 186, 352, 180, 346, 34, 23),
  horn(300, 166, 312, 132, 290, 98, 14),
  horn(330, 128, 372, 122, 386, 76, 14),
  horn(341, 88, 322, 74, 320, 40, 11),
].join('')
const EAR = 'M208 182C198 126 206 52 246 8C276 52 272 134 244 190Z'
const HEAD = 'M200 146C238 146 262 172 265 206L280 222L274 230L287 248L278 254L286 274L272 276C262 304 236 324 200 324Z'
const WING =
  'M236 346C246 292 290 236 344 212C366 202 386 200 400 190C399 208 394 220 386 230L400 231C393 249 382 259 369 264L383 268C372 286 357 294 342 296L355 302C332 328 292 346 246 372Z'

/** Fur, wings, antlers, fangs: a hare that means business. */
const BEAST =
  both(`<path d="${WING}" fill="#5b2f2a"/>
    <path d="M242 350C254 304 294 260 338 240C330 262 318 274 306 280L322 282C304 304 280 322 246 352Z" fill="#8c4a34"/>
    <path d="M262 330C290 296 320 268 366 236M266 340C296 318 326 296 356 270" stroke="#3b1e1f" stroke-width="2.5" fill="none"/>`) +
  both(`<path d="${EAR}" fill="#6d4630" transform="translate(3 5)" opacity=".5"/>
    <path d="${EAR}" fill="#7d5237"/>
    <path d="M221 172C213 126 222 74 246 42C261 78 257 134 239 178Z" fill="#d99a83"/>`) +
  `<path d="M200 296C262 296 300 340 306 420H94C100 340 138 296 200 296Z" fill="#6d4630"/>
   <path d="M136 330L150 352L158 338L170 366L180 346L200 384L220 346L230 366L242 338L250 352L264 330C240 306 160 306 136 330Z" fill="#e8d5ae"/>` +
  both(`<path d="${ANTLER}" fill="#3b1e1f" transform="translate(3 6)" opacity=".45"/>
    <path d="${ANTLER}" fill="#f0dfb8"/>
    <path d="M252 184C300 178 332 150 343 108" stroke="#cfb584" stroke-width="3" fill="none" stroke-linecap="round"/>`) +
  both(`<path d="${HEAD}" fill="#9a6a45"/><path d="M262 172C270 176 276 184 274 196L264 206Z" fill="#7d5237"/>`) +
  // a darker blaze up the forehead, and the light muzzle
  `<path d="M200 146C216 146 226 152 226 158C222 186 212 214 200 232C188 214 178 186 174 158C174 152 184 146 200 146Z" fill="#7d5237"/>
   <path d="M173 300C180 296 220 296 227 300C228 322 216 336 200 336C184 336 172 322 173 300Z" fill="#2a1416"/>
   <path d="M191 292H199.2V316L191 313ZM200.8 292H209V313L200.8 316Z" fill="#fbf3dc"/>` +
  both(`<path d="M212 294L227 292C227 312 223 326 217 338C213 324 211 310 212 294Z" fill="#fbf3dc"/>
    <path d="M200 250C222 244 244 256 244 276C244 296 222 304 200 296Z" fill="#ecd9b3"/>
    <path d="M213 222C222 202 244 194 260 200C258 218 240 232 213 222Z" fill="#241314"/>
    <path d="M217 220C226 205 243 199 255 203C252 217 237 227 217 220Z" fill="#f6b73c"/>
    <path d="M238 203.500C243 208 243 217 237 221.500C233 216 233 208 238 203.500Z" fill="#241314"/>
    <path d="M206 206C222 190 246 184 266 190L268 198C246 194 226 200 209 216Z" fill="#5a3724"/>
    <path d="M222 268l3 2M230 276l3 2M221 281l3 2" stroke="#9a6a45" stroke-width="3" stroke-linecap="round"/>
    <path d="M240 268C262 260 288 260 306 266M241 278C264 278 286 284 300 294" stroke="#fbf3dc" stroke-width="2" fill="none" stroke-linecap="round"/>`) +
  `<path d="M200 262C190 256 183 248 185 243C189 238 211 238 215 243C217 248 210 256 200 262Z" fill="#c2543f"/>
   <path d="M200 262V292" stroke="#6d4630" stroke-width="3"/>
   <path d="M152 368C176 390 224 390 248 368L258 384C226 412 174 412 142 384Z" fill="#b8402f"/>
   <path d="M192 392L178 420H196L200 402L204 420H222L208 392Z" fill="#9c3226"/>
   <circle cx="200" cy="394" r="11" fill="#fbf3dc"/><circle cx="200" cy="394" r="4.500" fill="#e2a83a"/>`

/** Only what sticks out against the moon: ears, antlers, head, wings. */
const SHADOW = both([EAR, ANTLER, HEAD, WING, 'M200 296C262 296 300 340 306 420H200Z'].map((d) => `<path d="${d}"/>`).join(''))

export const Beast = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 400 420" aria-hidden dangerouslySetInnerHTML={{ __html: BEAST }} />
)
export const BeastShadow = ({ className, eyes = true }: { className?: string; eyes?: boolean }) => (
  <svg
    className={className}
    viewBox="0 0 400 420"
    aria-hidden
    dangerouslySetInnerHTML={{
      __html: SHADOW + (eyes ? both('<path class="wp-eye" d="M217 220C226 205 243 199 255 203C252 217 237 227 217 220Z" fill="#f6b73c"/>') : ''),
    }}
  />
)

export const BEAST_BADGE = `<svg viewBox="4 0 392 344" aria-hidden="true"><g fill="#222a38">${both(`<path d="${EAR}"/><path d="${HEAD}"/><path d="${ANTLER}" stroke="#222a38" stroke-width="7" stroke-linejoin="round"/>`)}</g><g fill="#efe6d2">${both(
  '<path d="M212 226C220 200 246 188 268 194C266 220 242 238 212 226Z"/><path d="M210 284H232C232 306 226 322 219 336C213 322 210 306 210 284Z"/>',
)}<path d="M186 250H214L200 268Z"/></g></svg>`

// ---------- the villagers ----------

const SKIN = '#e8b98d'
const INK = '#2a1c1c'
const face = (skin = SKIN, extra = '') => `<path d="M100 48C126 48 138 68 137 92C136 122 120 140 100 140C80 140 64 122 63 92C62 68 74 48 100 48Z" fill="${skin}"/>
  <circle cx="76" cy="106" r="9" fill="#dc8a6d" opacity=".7"/><circle cx="124" cy="106" r="9" fill="#dc8a6d" opacity=".7"/>
  <circle cx="84" cy="91" r="4" fill="${INK}"/><circle cx="116" cy="91" r="4" fill="${INK}"/>
  <path d="M96 94C94 108 92 112 100 113C108 113 107 107 104 101" fill="#d99c70"/>${extra}`
const coat = (c: string) => `<path d="M28 220C28 166 56 138 100 138C144 138 172 166 172 220Z" fill="${c}"/>`

const PEOPLE: Record<Exclude<Role, 'wolpi'>, string> = {
  villager: `${coat('#4c6b53')}
    <path d="M80 140L100 172L120 140L112 134H88Z" fill="#f6ecd2"/><path d="M62 146L74 220H86L78 142ZM138 146L126 220H114L122 142Z" fill="#7a4a2c"/>
    <path d="M78 184H122V194H78Z" fill="#7a4a2c"/>
    ${face(SKIN, `<path d="M88 122C94 129 106 129 112 122" stroke="${INK}" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M76 80l14-2M110 78l14 2" stroke="#8b5a34" stroke-width="4" stroke-linecap="round"/>`)}
    <path d="M34 66C52 58 60 58 66 56C68 30 82 20 100 20C118 20 132 30 134 56C140 58 148 58 166 66C150 78 50 78 34 66Z" fill="#d9a94a"/><path d="M66 56C84 63 116 63 134 56L133 46C116 53 84 53 67 46Z" fill="#b8402f"/>
    <path d="M144 168H180V212C180 218 144 218 144 212Z" fill="#e2a83a"/><path d="M180 178C196 176 196 206 180 204V197C187 198 187 184 180 185Z" fill="#cdd8cc"/><path d="M140 168C138 156 150 154 154 158C158 150 170 152 172 158C182 154 186 166 182 172H142Z" fill="#fbf6e6"/><path d="M154 180V206M168 180V206" stroke="#c4882a" stroke-width="3"/>`,
  kraeuter: `${coat('#6b3f5e')}
    <path d="M52 150C70 182 130 182 148 150L160 166C136 206 64 206 40 166Z" fill="#8f5a7d"/><path d="M66 168l-6 18M84 178l-4 20M116 178l4 20M134 168l6 18" stroke="#6b3f5e" stroke-width="3"/>
    <path d="M100 26C140 26 154 62 148 104C146 124 138 140 126 148H74C62 140 54 124 52 104C46 62 60 26 100 26Z" fill="#b8402f"/>
    ${face(SKIN, `<path d="M90 124C96 128 104 128 110 124" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M75 82l15-4M125 82l-15-4" stroke="#cfc9bb" stroke-width="4" stroke-linecap="round"/><circle cx="113" cy="119" r="2.500" fill="#8b5a34"/>`)}
    <path d="M63 78C76 74 92 64 100 50C108 64 124 74 137 78C136 56 124 42 100 42C76 42 64 56 63 78Z" fill="#cfc9bb"/>
    <path d="M58 70C70 40 130 40 142 70C132 34 118 28 100 28C82 28 68 34 58 70Z" fill="#b8402f"/>
    <g fill="#f6ecd2"><circle cx="70" cy="44" r="3.500"/><circle cx="100" cy="33" r="3.500"/><circle cx="130" cy="44" r="3.500"/><circle cx="57" cy="100" r="3.500"/><circle cx="143" cy="100" r="3.500"/><circle cx="54" cy="72" r="3.500"/><circle cx="146" cy="72" r="3.500"/></g>
    <path d="M76 182H128C128 206 118 214 102 214C86 214 76 206 76 182Z" fill="#f6ecd2"/><path d="M127 188C142 186 140 206 122 204" stroke="#f6ecd2" stroke-width="6" fill="none"/><path d="M76 190H128" stroke="#4c7ea0" stroke-width="4"/>
    <path d="M92 174C84 164 100 160 92 148M110 174C102 164 118 160 110 148" stroke="#fbf6e6" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>`,
  wirt: `${coat('#f0e4c6')}
    <path d="M62 150H138L144 220H56Z" fill="#fbf6e6"/><path d="M70 150L80 138M130 150L120 138" stroke="#8a2f28" stroke-width="8"/><path d="M66 176H134" stroke="#8a2f28" stroke-width="5"/>
    ${face('#eab78c', `<path d="M100 116C90 108 76 112 68 122C62 128 54 124 56 116C46 126 58 142 74 136C86 134 94 130 100 124C106 130 114 134 126 136C142 142 154 126 144 116C146 124 138 128 132 122C124 112 110 108 100 116Z" fill="#7a3b22"/><path d="M74 80l16-1M110 79l16 1" stroke="#7a3b22" stroke-width="5" stroke-linecap="round"/>`)}
    <path d="M62 80C58 66 64 58 70 54C66 70 66 76 66 90ZM138 80C142 66 136 58 130 54C134 70 134 76 134 90Z" fill="#7a3b22"/><path d="M78 58C86 50 96 50 104 52" stroke="#fbf3dc" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
    <circle cx="152" cy="142" r="13" fill="none" stroke="#a86f1c" stroke-width="8"/><path fill-rule="evenodd" d="M148 154V214H172V204H164V198H172V188H156V154Z" fill="#a86f1c"/>`,
  jaga: `<path d="M150 60L158 56L178 214L164 216Z" fill="#7a4a2c"/><path d="M147 20L153 19L160 74L151 75Z" fill="#4b5250"/>
    ${coat('#5d6f60')}<path d="M80 140L100 180L120 140L146 158L118 220H82L54 158Z" fill="#33483c"/><circle cx="100" cy="196" r="4" fill="#d9b45a"/><circle cx="100" cy="212" r="4" fill="#d9b45a"/>
    ${face(SKIN, `<path d="M63 100C64 134 76 162 100 164C124 162 136 134 137 100C128 112 118 116 100 114C82 116 72 112 63 100Z" fill="#8a5a3a"/><path d="M89 126C95 130 105 130 111 126" stroke="${INK}" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M74 82l17 2M109 84l17-2" stroke="#6d4024" stroke-width="5" stroke-linecap="round"/>`)}
    <path d="M42 70C58 62 62 60 66 58L76 24C90 30 108 30 122 22L134 58C140 60 146 62 160 66C140 82 60 84 42 70Z" fill="#33483c"/><path d="M66 58C84 65 116 65 134 58L131 48C116 55 84 55 69 48Z" fill="#b8402f"/>
    <path d="${horn(128, 54, 146, 34, 156, 2, 18)}${horn(128, 54, 150, 40, 170, 12, 16)}" fill="#e7d9b4"/><path d="M130 52L150 12" stroke="#5a3724" stroke-width="3"/>`,
  tandler: `${coat('#3f5f78')}
    <path d="M78 140L100 178L122 140L114 134H86Z" fill="#f6ecd2"/><path d="M100 150L86 142V160ZM100 150L114 142V160Z" fill="#b8402f"/>
    ${face('#ebc09a', `<path d="M90 121C98 128 110 126 116 118" stroke="${INK}" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M100 112C92 108 84 111 80 116C88 118 95 117 100 115C105 117 112 118 120 116C116 111 108 108 100 112Z" fill="${INK}"/><path d="M75 82l15-6M110 77l15 1" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="116" cy="91" r="12" fill="none" stroke="#d9b45a" stroke-width="3.500"/><path d="M127 96C134 112 132 130 126 146" stroke="#d9b45a" stroke-width="2" fill="none"/>`)}
    <path d="M44 62H156V70C130 78 70 78 44 70ZM68 62L64 14C84 8 116 8 136 14L132 62Z" fill="${INK}"/><path d="M67 50H133L132 62H68Z" fill="#d9a94a"/>
    <g fill="#f0dfb8"><path d="${horn(72, 14, 40, 6, 34, -20, 11)}${horn(50, 4, 38, 4, 22, -4, 7)}${horn(128, 14, 160, 6, 166, -20, 11)}${horn(150, 4, 162, 4, 178, -4, 7)}" transform="translate(0 6)"/></g>
    <path d="M136 176H176L172 216H140Z" fill="#8d99a0"/><path d="M134 170H178V180H134Z" fill="#f6ecd2"/><path d="M146 180C146 192 152 192 152 182C152 200 160 200 160 180Z" fill="#f6ecd2"/><path d="M154 172L172 128L180 131L164 174Z" fill="#7a4a2c"/>`,
}

/** Everybody's portrait fills the same frame, so an open window looks alike from across the table. */
export function Portrait({ role, className }: { role: Role; className?: string }) {
  return (
    <svg
      className={`wp-portrait ${className ?? ''}`}
      viewBox="0 -16 200 236"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: role === 'wolpi' ? `<g transform="translate(-4 2) scale(.52)">${BEAST}</g>` : PEOPLE[role] }}
    />
  )
}

/** One wing of the shutters, with the heart every Bavarian shutter has. */
export function Shutter({ side }: { side: 'l' | 'r' }) {
  return (
    <svg className={`wp-shutter ${side}`} viewBox="0 0 100 236" preserveAspectRatio="none" aria-hidden>
      <path
        fillRule="evenodd"
        d="M0 0H100V236H0ZM50 74C36 60 28 52 28 42C28 33 35 28 41 28C46 28 49 31 50 35C51 31 54 28 59 28C65 28 72 33 72 42C72 52 64 60 50 74Z"
        className="wp-shutter-wood"
      />
      <path d="M8 88H92V152H8ZM8 162H92V228H8ZM8 8H92V14H8Z" className="wp-shutter-panel" />
      <path d="M14 98H86M14 108H86M14 118H86M14 128H86M14 138H86M14 172H86M14 182H86M14 192H86M14 202H86M14 212H86" className="wp-shutter-slat" />
    </svg>
  )
}
