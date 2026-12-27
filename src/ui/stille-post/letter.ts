// A finished letter as one tall picture, to keep or to send around.
import type { Kind } from '../../game/stille-post/game'
import { decodeInk, GRID } from '../../game/stille-post/ink'
import { t } from '../../lang'
import { paint, PAPER } from './paint'
import { DID } from './words'

export interface LetterLink {
  name: string
  kind: Kind
  text?: string
  ink?: string
  auto: boolean
  likes: number
}

const W = 1080
const RIM = 34
const PAD = 100
const SHEET = W - 2 * PAD
const HAND = 'Kalam, "Bradley Hand", "Segoe Print", cursive'
const SERIF = '"Cormorant Garamond", Georgia, serif'
const SANS = 'Karla, system-ui, sans-serif'

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    let rest = word
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    // a single word wider than the paper
    while (ctx.measureText(rest).width > width) {
      let n = rest.length - 1
      while (n > 1 && ctx.measureText(rest.slice(0, n)).width > width) n--
      lines.push(rest.slice(0, n))
      rest = rest.slice(n)
    }
    line = rest
  }
  return [...lines, line]
}

/** As many lines as needed, but all about equally long. */
function balance(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines = wrap(ctx, text, width)
  let [low, high] = [width / 2, width]
  while (high - low > 8) {
    const mid = (low + high) / 2
    if (wrap(ctx, text, mid).length > lines.length) low = mid
    else high = mid
  }
  return wrap(ctx, text, high)
}

/** Slanted red and blue bars along a strip. */
function airmail(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = PAPER
  ctx.fillRect(x, y, w, h)
  const step = 48
  for (let i = -1, d = x + y - ((x + y) % step) - step; d < x + y + w + h + step; d += step, i++) {
    ctx.fillStyle = Math.round(d / step) % 2 ? '#b3261e' : '#2467b0'
    ctx.beginPath()
    // bars where x + y is between d and d + 26
    ctx.moveTo(d - y, y)
    ctx.lineTo(d + 26 - y, y)
    ctx.lineTo(d + 26 - y - h, y + h)
    ctx.lineTo(d - y - h, y + h)
    ctx.fill()
  }
  ctx.restore()
}

export async function letterImage(owner: string, links: LetterLink[]): Promise<Blob | null> {
  await Promise.race([
    Promise.all([`700 60px Kalam`, `700 90px "Cormorant Garamond"`, `600 32px Karla`].map((f) => document.fonts.load(f).catch(() => []))),
    new Promise((r) => setTimeout(r, 2500)),
  ])
  const canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')!
  const TEXT = `700 60px ${HAND}`
  const LINE = 74
  ctx.font = TEXT
  const rows = links.map((l) => ({ ...l, lines: l.text === undefined ? [] : balance(ctx, l.text, SHEET - 40) }))
  const HEAD = 250
  const NAME = 62
  const GAP = 54
  const heights = rows.map((r) => NAME + (r.text === undefined ? SHEET : r.lines.length * LINE) + GAP)
  canvas.width = W
  canvas.height = HEAD + heights.reduce((a, b) => a + b, 0) + 110
  const H = canvas.height
  ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#fdf1cf'
  ctx.fillRect(0, 0, W, H)
  airmail(ctx, 0, 0, W, RIM)
  airmail(ctx, 0, H - RIM, W, RIM)
  airmail(ctx, 0, 0, RIM, H)
  airmail(ctx, W - RIM, 0, RIM, H)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#23262f'
  ctx.font = `700 92px ${SERIF}`
  ctx.fillText('Stille Post', PAD, 150)
  ctx.font = `600 34px ${SANS}`
  ctx.fillStyle = '#5a4a24'
  ctx.fillText(t('A letter from {name}', { name: owner }), PAD, 202, SHEET - 260)

  // postmark
  ctx.strokeStyle = ctx.fillStyle = 'rgba(179,38,30,.8)'
  ctx.lineWidth = 5
  for (const r of [72, 54]) {
    ctx.beginPath()
    ctx.arc(W - PAD - 176, 142, r, 0, 7)
    ctx.stroke()
  }
  ctx.font = `700 30px ${SANS}`
  ctx.textAlign = 'center'
  const today = new Date()
  ctx.fillText(`${today.getDate()}.${today.getMonth() + 1}.`, W - PAD - 176, 142)
  ctx.fillText(String(today.getFullYear()), W - PAD - 176, 174)
  for (const y of [108, 130, 152, 174]) {
    ctx.beginPath()
    ctx.moveTo(W - PAD - 100, y)
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(W - PAD - 100 + i * 26 + 13, y + (i % 2 ? 12 : -12), W - PAD - 100 + i * 26 + 26, y)
    ctx.stroke()
  }

  const pad = document.createElement('canvas')
  pad.width = pad.height = SHEET
  const ink = pad.getContext('2d')!
  ink.scale(SHEET / GRID, SHEET / GRID)

  let y = HEAD
  rows.forEach((r, i) => {
    ctx.textAlign = 'left'
    ctx.font = `600 32px ${SANS}`
    ctx.fillStyle = '#5a4a24'
    const stamps = r.likes ? `, ${t('{n} edelweiss', { n: r.likes })}` : ''
    ctx.fillText(r.auto ? t('The postman stood in for {name}', { name: r.name }) : `${t(DID[r.kind], { name: r.name })}${stamps}`, PAD, y + 34, SHEET)
    let top = y + NAME
    if (r.text === undefined) {
      ctx.fillStyle = 'rgba(80,55,0,.28)'
      ctx.fillRect(PAD + 8, top + 10, SHEET, SHEET)
      ctx.fillStyle = PAPER
      ctx.fillRect(PAD, top, SHEET, SHEET)
      paint(ink, decodeInk(r.ink ?? '') ?? [])
      ctx.drawImage(pad, PAD, top)
    } else {
      ctx.textAlign = 'center'
      ctx.fillStyle = '#23262f'
      ctx.font = TEXT
      for (const line of r.lines) ctx.fillText(line, W / 2, (top += LINE) - 18)
    }
    y += heights[i]
  })
  ctx.textAlign = 'center'
  ctx.font = `600 28px ${SANS}`
  ctx.fillStyle = '#5a4a24'
  ctx.fillText(`${location.host}${location.pathname}`, W / 2, H - RIM - 36)
  return new Promise((done) => canvas.toBlob(done, 'image/png'))
}
