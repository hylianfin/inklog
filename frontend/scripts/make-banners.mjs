// Draws the site's banners: node scripts/make-banners.mjs
// Plain ink only. Squids, octopuses and lettering like the game's are Nintendo's.
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const LIME = "#c8ff1a"
const PURPLE = "#7a22ff"

/** Drawn around each picture and cut off, or the ink would stop at its edges. */
const EDGE = 80

/** The same numbers on every run, so that the pictures only change on purpose. */
function randomFrom(seed) {
  let state = seed
  return (from = 0, to = 1) => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return from + (state / 4294967296) * (to - from)
  }
}

const circle = (x, y, r) =>
  `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`
const line = (x1, y1, x2, y2, width) =>
  `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-width="${width.toFixed(1)}"/>`

/** A splat: a lumpy middle, arms that end in a blob, and loose drops. */
function splat({ x, y, size, seed, arms = 11, drips = 0 }) {
  const random = randomFrom(seed)
  let shapes = circle(x, y, size * 0.52)
  for (let i = 0; i < 7; i++) {
    const angle = random(0, Math.PI * 2)
    const away = size * random(0.2, 0.38)
    shapes += circle(
      x + Math.cos(angle) * away,
      y + Math.sin(angle) * away,
      size * random(0.22, 0.34)
    )
  }
  for (let i = 0; i < arms; i++) {
    const angle = ((i + random(-0.3, 0.3)) / arms) * Math.PI * 2
    const reach = size * random(0.72, 1.2)
    const width = size * random(0.07, 0.15)
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    const [endX, endY] = [x + dx * reach, y + dy * reach]
    // Thick where it leaves the middle, thin on the way, round at the end.
    shapes += line(x, y, x + dx * reach * 0.62, y + dy * reach * 0.62, width * 2.1)
    shapes += line(x, y, endX, endY, width)
    shapes += circle(endX, endY, width * random(0.85, 1.35))
    if (random() > 0.45) {
      const further = reach + size * random(0.17, 0.34)
      shapes += circle(x + dx * further, y + dy * further, width * random(0.3, 0.6))
    }
  }
  for (let i = 0; i < drips; i++) {
    const dripX = x + size * random(-0.45, 0.45)
    const end = y + size * random(0.85, 1.5)
    const width = size * random(0.06, 0.09)
    shapes += line(dripX, y, dripX, y + (end - y) * 0.6, width * 2)
    shapes += line(dripX, y, dripX, end, width)
    shapes += circle(dripX, end, width * 0.95)
  }
  return shapes
}

/** Dots that shrink from the middle of the patch outwards. */
function dots({ x, y, size, step }) {
  let shapes = ""
  for (let row = -size; row <= size; row += step) {
    const shift = Math.round(row / step) % 2 ? step / 2 : 0
    for (let column = -size; column <= size; column += step) {
      const away = Math.hypot(column + shift, row) / size
      if (away < 1) {
        shapes += circle(x + column + shift, y + row, step * 0.4 * (1 - away))
      }
    }
  }
  return shapes
}

/** Slanted bars side by side. */
const bars = ({ x, y, width, height, count, gap }) =>
  Array.from({ length: count }, (_, i) => {
    const left = x + i * (width + gap)
    const slant = height * 0.42
    return `<path d="M${left + slant} ${y}h${width}l${-slant} ${height}h${-width}z"/>`
  }).join("")

function banner({ width, height, background, shade, patches, splats }) {
  const ink = (color, shapes) =>
    `<g fill="${color}" stroke="${color}" stroke-width="0" stroke-linecap="round" filter="url(#ink)">${shapes}</g>`
  const [wide, high] = [width + 2 * EDGE, height + 2 * EDGE]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="${-EDGE} ${-EDGE} ${wide} ${high}">
  <defs>
    <!-- Blurs the shapes into each other, then cuts a sharp edge again. -->
    <filter id="ink" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="9"/>
      <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -12"/>
    </filter>
  </defs>
  <rect x="${-EDGE}" y="${-EDGE}" width="${wide}" height="${high}" fill="${background}"/>
  <g fill="${shade}">${patches}</g>
  ${splats.map(({ color, ...shape }) => ink(color, splat(shape))).join("")}
</svg>`
  return sharp(Buffer.from(svg)).extract({
    left: EDGE,
    top: EDGE,
    width,
    height,
  })
}

const pictures = {
  // Shown behind white text, so the middle stays dark.
  "home-hero": banner({
    width: 1456,
    height: 819,
    background: "#0b0b0c",
    shade: "#1a1a1d",
    patches:
      dots({ x: 560, y: 210, size: 190, step: 24 }) +
      dots({ x: 960, y: 600, size: 230, step: 26 }) +
      bars({ x: 250, y: 470, width: 30, height: 190, count: 7, gap: 24 }) +
      bars({ x: 880, y: 90, width: 34, height: 210, count: 6, gap: 26 }),
    splats: [
      { color: "#161618", x: 700, y: 440, size: 230, seed: 5 },
      { color: LIME, x: 70, y: 330, size: 205, seed: 21, drips: 2 },
      { color: PURPLE, x: 215, y: 660, size: 120, seed: 8 },
      { color: LIME, x: 330, y: 40, size: 95, seed: 12, drips: 2 },
      { color: PURPLE, x: 1385, y: 420, size: 215, seed: 34, drips: 2 },
      { color: LIME, x: 1235, y: 690, size: 125, seed: 47 },
      { color: PURPLE, x: 1090, y: 30, size: 110, seed: 60, drips: 2 },
    ],
  }),
  // Only the top of this one shows, wide on computers and narrow on phones.
  "player-banner": banner({
    width: 1672,
    height: 941,
    background: "#e9e8ed",
    shade: "#d9d7df",
    patches:
      dots({ x: 690, y: 170, size: 210, step: 26 }) +
      dots({ x: 1180, y: 520, size: 260, step: 30 }) +
      bars({ x: 930, y: 30, width: 36, height: 230, count: 6, gap: 28 }) +
      bars({ x: 330, y: 520, width: 40, height: 260, count: 7, gap: 30 }),
    splats: [
      { color: "#dddbe3", x: 470, y: 250, size: 190, seed: 5 },
      { color: LIME, x: 130, y: 60, size: 205, seed: 21, drips: 3 },
      { color: PURPLE, x: 1330, y: 10, size: 150, seed: 60, drips: 3 },
      { color: LIME, x: 1600, y: 235, size: 135, seed: 47 },
      { color: PURPLE, x: 1540, y: 800, size: 220, seed: 34 },
      { color: LIME, x: 60, y: 850, size: 150, seed: 12 },
    ],
  }),
  "demo-player": banner({
    width: 260,
    height: 260,
    background: "#17151f",
    shade: "#25222f",
    patches: dots({ x: 200, y: 210, size: 90, step: 16 }),
    splats: [{ color: LIME, x: 125, y: 120, size: 82, seed: 21, drips: 2 }],
  }),
}

for (const [name, picture] of Object.entries(pictures)) {
  const file = new URL(`../public/images/${name}.webp`, import.meta.url)
  const { size } = await picture
    .webp({ quality: 86 })
    .toFile(fileURLToPath(file))
  console.log(`${name}: ${Math.round(size / 1024)} KB`)
}
