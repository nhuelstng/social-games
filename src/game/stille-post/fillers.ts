// When somebody hands in nothing at all, the postman draws or writes something
// himself, so that the letter still gets round the table.
import { encodeInk, type Stroke } from './ink'

const [INK, RED, YELLOW, GREEN, BLUE, BROWN, PINK] = [0, 1, 2, 3, 4, 5, 6]

const line = (colour: number, size: number, ...pts: number[]): Stroke => ({ colour, size, pts })
/** Part of an ellipse, angles in turns. */
const arc = (colour: number, size: number, cx: number, cy: number, rx: number, ry: number, from = 0, to = 1): Stroke => {
  const n = Math.max(4, Math.ceil(Math.abs(to - from) * 22))
  const pts: number[] = []
  for (let i = 0; i <= n; i++) {
    const a = (from + ((to - from) * i) / n) * 2 * Math.PI
    pts.push(Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a)))
  }
  return { colour, size, pts }
}
const dot = (colour: number, size: number, x: number, y: number) => line(colour, size, x, y)
const spiral = (colour: number, size: number, cx: number, cy: number, r: number, turns: number): Stroke => {
  const pts: number[] = []
  const n = turns * 18
  for (let i = 0; i <= n; i++) {
    const a = (i / 18) * 2 * Math.PI
    pts.push(Math.round(cx + ((r * i) / n) * Math.cos(a)), Math.round(cy + ((r * i) / n) * Math.sin(a)))
  }
  return { colour, size, pts }
}

export const FILLER_DRAWINGS: string[] = [
  // a potato that is pleased with itself
  [
    arc(BROWN, 1, 500, 520, 270, 210), dot(BROWN, 0, 380, 640), dot(BROWN, 0, 640, 610), dot(BROWN, 0, 560, 680),
    dot(INK, 2, 420, 470), dot(INK, 2, 580, 470), arc(INK, 1, 500, 540, 90, 60, 0.05, 0.45),
    line(BROWN, 1, 420, 720, 400, 850, 350, 860), line(BROWN, 1, 590, 715, 610, 850, 660, 860),
    line(BROWN, 1, 235, 500, 120, 420), line(BROWN, 1, 768, 500, 880, 400), line(GREEN, 1, 500, 310, 470, 220), line(GREEN, 1, 500, 310, 550, 230),
  ],
  // a snail with a letter on its house
  [
    spiral(BROWN, 1, 540, 470, 200, 3), line(INK, 1, 180, 690, 840, 690, 900, 660), arc(INK, 1, 250, 560, 70, 130, 0.25, 0.75),
    line(INK, 1, 250, 430, 300, 420, 330, 560), line(INK, 1, 230, 430, 200, 320), line(INK, 1, 280, 420, 310, 315),
    dot(INK, 2, 200, 310), dot(INK, 2, 312, 305), line(RED, 1, 470, 160, 690, 160, 690, 290, 470, 290, 470, 160, 580, 235, 690, 160),
  ],
  // a sausage running away
  [
    arc(RED, 2, 500, 430, 280, 90), line(RED, 1, 215, 430, 180, 400), line(RED, 1, 215, 435, 175, 460), line(RED, 1, 785, 430, 825, 400), line(RED, 1, 785, 435, 825, 465),
    dot(INK, 1, 640, 410), dot(INK, 1, 705, 410), arc(INK, 0, 670, 440, 30, 22, 0.05, 0.45),
    line(INK, 1, 400, 520, 330, 650, 240, 640), line(INK, 1, 600, 520, 690, 640, 650, 750, 710, 760),
    line(YELLOW, 1, 60, 380, 140, 380), line(YELLOW, 1, 40, 450, 130, 450), line(YELLOW, 1, 70, 520, 140, 520), line(GREEN, 1, 60, 790, 940, 790),
  ],
  // a mountain with a hat and a moustache
  [
    line(BLUE, 1, 80, 860, 480, 260, 620, 440, 700, 370, 940, 860, 80, 860), line(GREEN, 2, 370, 270, 600, 270),
    line(GREEN, 1, 410, 255, 430, 130, 545, 130, 565, 255), line(RED, 1, 545, 130, 620, 60),
    dot(INK, 2, 440, 510), dot(INK, 2, 560, 510), line(BROWN, 2, 500, 610, 420, 640, 360, 600), line(BROWN, 2, 500, 610, 580, 640, 640, 600),
  ],
  // a cloud that rains fish
  [
    arc(BLUE, 1, 340, 270, 130, 100, 0.3, 0.8), arc(BLUE, 1, 510, 210, 140, 120, 0.52, 0.98), arc(BLUE, 1, 670, 280, 120, 90, 0.7, 1.2), line(BLUE, 1, 300, 365, 710, 360),
    ...[[330, 520], [560, 480], [700, 640], [430, 730]].flatMap(([x, y], i) => [
      arc([RED, YELLOW, GREEN, PINK][i], 1, x, y, 55, 28), line([RED, YELLOW, GREEN, PINK][i], 1, x + 55, y, x + 95, y - 30, x + 95, y + 30, x + 55, y), dot(INK, 0, x - 30, y - 5),
    ]),
  ],
  // the postman himself, asleep under a tree
  [
    line(BROWN, 2, 700, 850, 700, 420), arc(GREEN, 2, 700, 280, 180, 150), arc(PINK, 1, 380, 700, 70, 70), line(INK, 0, 345, 700, 370, 706), line(INK, 0, 395, 706, 420, 700),
    arc(YELLOW, 2, 380, 640, 85, 30, 0.5, 1), line(YELLOW, 2, 300, 650, 470, 650), line(BLUE, 2, 430, 760, 620, 830, 860, 850), line(INK, 2, 860, 850, 880, 800),
    line(INK, 1, 230, 560, 280, 560, 230, 610, 280, 610), line(INK, 1, 130, 430, 210, 430, 130, 510, 210, 510), line(GREEN, 1, 80, 870, 930, 870),
  ],
].map(encodeInk)

/** What the postman writes when nobody described the picture. All of it can be drawn. */
export const FILLER_TEXTS = [
  'The postman spilled his coffee on this one',
  'A cow has eaten the letter',
  'A dumpling thinking about its life',
  'Two mountains arguing about a cloud',
  'The mayor in the bathtub',
  'A goat on top of a post bus',
  'Grandma winning at arm wrestling',
  'A pretzel that is too big for the door',
  'Someone lost a shoe and a snail found it',
  'The whole village is stuck in one lift',
  'A very small horse in a very big hat',
  'A radish wearing sunglasses',
]
