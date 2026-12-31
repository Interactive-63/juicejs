// The juice bar's things, drawn once and used by every scene: fruit, a basket, a glass, a speaker, a bell and a phone.
// Each is a string of SVG that takes its size from its style.

const YOGHURT = '#FFFAEC', PLUM = '#2B0F2A', BURNT = '#C93A14', DEEP = '#9E2A0B', ORANGE = '#FF9E2C', PALE = '#FFD98A'
// A fruit is its rim and its flesh.
export const LIME = ['#9DB03C', '#C9D96B'], MANGO = ['#DB7A12', ORANGE], RUBY = [BURNT, '#E8552A']

// The eight segments of a slice as one outline, each a wedge with round corners. A stroke would round them for less,
// but a browser draws those one by one and holds the page up the first time.
const SEGMENTS = Array.from({ length: 8 }, (_, i) => {
  const turn = (i * Math.PI) / 4, c = Math.cos(turn), s = Math.sin(turn)
  const at = (x, y) => `${(x * c - y * s).toFixed(2)} ${(x * s + y * c).toFixed(2)}`
  const round = (x, y) => `A3.5 3.5 0 0 0 ${at(x, y)}`
  return `M${at(3.24, -13.67)}L${at(17.24, -47.67)}${round(16.16, -51.75)}Q${at(0, -64.46)} ${at(-16.16, -51.75)}${round(-17.24, -47.67)}L${at(-3.24, -13.67)}${round(3.24, -13.67)}Z`
}).join('')
// What is inside a slice: its rim, its pith and its segments.
const inside = (rim: string, flesh: string) => `<circle r="70" fill="${rim}"/><circle r="60" fill="${YOGHURT}"/><path fill="${flesh}" d="${SEGMENTS}"/>`
// A slice: its rim, its pith and its segments.
export const slice = ([rim, flesh]: string[], more = '') => `<svg class="slice" viewBox="-72 -72 144 144" ${more}>${inside(rim, flesh)}</svg>`

// A basket with fruit showing over its rim. The front is apart from the back, so something can drop in between.
export const basket = `<div class="basket"><svg class="back" viewBox="0 0 140 120"><path d="M26 74C26 0 114 0 114 74" fill="none" stroke="${DEEP}" stroke-width="10"/></svg>` +
  `<div class="fruits">${[LIME, MANGO, RUBY].map((fruit) => slice(fruit)).join('')}</div>` +
  `<svg class="front" viewBox="0 0 140 120"><path fill="${BURNT}" d="M10 56H130L118 104Q115 118 101 118H39Q25 118 22 104Z"/><path d="M36 82H104M42 100H98" fill="none" stroke="${PALE}" stroke-width="5" stroke-linecap="round"/><rect x="1" y="44" width="138" height="22" rx="11" fill="${DEEP}"/></svg></div>`

let glasses = 0
// A glass of juice with a straw. How full it is follows --fill, 0 to 1.
export const glass = (fruit: string[] = MANGO) => {
  const id = `glass-${++glasses}`
  return `<svg class="glass" viewBox="0 0 120 140"><clipPath id="${id}"><path d="M25 38H87L79 120Q78 128 70 128H42Q34 128 33 120Z"/></clipPath>` +
    `<path fill="${YOGHURT}" d="M16 28H96L87 122Q86 136 72 136H40Q26 136 25 122Z"/><g clip-path="url(#${id})"><path class="level" fill="${fruit[1]}" d="M0 42Q18 34 36 42T72 42T108 42T144 42V150H0Z"/></g>` +
    `<path d="M52 104L68 6H86" fill="none" stroke="${BURNT}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><svg x="70" y="8" width="46" height="46" viewBox="-72 -72 144 144">${inside(fruit[0], fruit[1])}</svg></svg>`
}

// A speaker whose big cone can be moved by itself.
export const speaker = `<svg class="speaker" viewBox="0 0 110 140"><path fill="${PLUM}" d="M32 2H78Q108 2 108 32V108Q108 138 78 138H12Q2 138 2 128V32Q2 2 32 2Z"/><circle cx="55" cy="32" r="14" fill="${PALE}"/><circle cx="55" cy="32" r="6" fill="${PLUM}"/>` +
  `<g class="cone"><circle cx="55" cy="90" r="36" fill="${PALE}"/><circle cx="55" cy="90" r="26" fill="${BURNT}"/><circle cx="55" cy="90" r="10" fill="${PLUM}"/></g></svg>`

// The bell on the counter.
export const bell = `<svg class="bell" viewBox="0 0 120 100"><rect x="55" y="12" width="10" height="16" fill="${PLUM}"/><circle cx="60" cy="10" r="9" fill="${PLUM}"/><path fill="${BURNT}" d="M12 78C12 42 33 24 60 24S108 42 108 78Z"/>` +
  `<path d="M28 66C30 50 40 40 52 37" fill="none" stroke="${PALE}" stroke-width="6" stroke-linecap="round"/><rect x="2" y="78" width="116" height="16" rx="8" fill="${PLUM}"/></svg>`

// A phone, with the lines that show it buzzing on both sides of it.
export const phone = `<svg class="phone-line left" viewBox="0 0 40 120"><path d="M30 34Q18 60 30 86M14 18Q-4 60 14 102" fill="none" stroke="${BURNT}" stroke-width="9" stroke-linecap="round"/></svg>` +
  `<div class="handset"><i></i></div><svg class="phone-line right" viewBox="0 0 40 120"><path d="M10 34Q22 60 10 86M26 18Q44 60 26 102" fill="none" stroke="${BURNT}" stroke-width="9" stroke-linecap="round"/></svg>`

// One tone as a wave: how many swings, whether they get closer or further apart, how high, and their shape.
export function wave({ wave: kind, note, slide, volume }) {
  const W = 300, MID = 50, swings = { low: 3, mid: 5, high: 8 }[note] ?? 5, tall = 8 + 36 * Math.sqrt(Math.max(0, +volume))
  // The width of each swing shrinks or grows by as much as the pitch slides.
  const widths = Array.from({ length: swings }, (_, i) => 1 / (1 + (Math.max(0.15, +slide) - 1) * (i / Math.max(1, swings - 1))))
  const all = widths.reduce((a, b) => a + b, 0)
  let x = 0, d = `M0 ${MID}`
  for (const share of widths) {
    const w = (share / all) * W, to = (n) => (x + w * n).toFixed(1), up = (MID - tall).toFixed(1), down = (MID + tall).toFixed(1)
    if (kind == 'square') d += `V${up}H${to(0.5)}V${down}H${to(1)}V${MID}`
    else if (kind == 'sawtooth') d += `L${to(1)} ${up}V${down}L${to(1)} ${MID}`
    else if (kind == 'triangle') d += `L${to(0.25)} ${up}L${to(0.75)} ${down}L${to(1)} ${MID}`
    // A sine's two bends, each a curve that is flat at its top.
    else d += `C${to(0.18)} ${(MID - tall * 1.33).toFixed(1)} ${to(0.32)} ${(MID - tall * 1.33).toFixed(1)} ${to(0.5)} ${MID}S${to(0.82)} ${(MID + tall * 1.33).toFixed(1)} ${to(1)} ${MID}`
    x += w
  }
  return d
}
