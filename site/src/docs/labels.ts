// Show the juice: the line beside everything on the page that carries one.
import { clock } from '../crate/juice'
import { toggle } from './controls'
import { $, $$, clamp } from './page'

// Attributes that are not a line of their own.
const NOT_LINES = /^juice-(channel|text|to|threshold|intensity|off)$/
// Where the same line over and over would hide what it is about.
const LEFT_BARE = '.table, .names, .chips, .menu'
// Things this near the top of the window have their line under them, px. Then how far a line sits from its element, how
// far from the window's edge, and how far it steps down when another is in its way.
const HEADER_TOP = 44, OVER = 15, UNDER = 2, IN = 10, EDGE = 4, STEP = 4

let on = false
let list: { el: Element; tag: HTMLElement; wide: number; tall: number }[] = []

/** Writes the lines again for what is on the page now. */
export function relabel(): void {
  if (!on) return
  const at = $('.labels')
  at.textContent = ''
  list = $$('header *, main *').flatMap((el) => {
    const line = [...el.attributes].filter(({ name }) => name.startsWith('juice-') && !NOT_LINES.test(name)).map(({ name, value }) => (value ? `${name}="${value}"` : name)).join(' ')
    // One is enough for a row of buttons that all carry the same line
    const twin = el.previousElementSibling ?? el.parentElement!.previousElementSibling?.querySelector('button')
    if (!line || el.closest(LEFT_BARE) || (line == 'juice-press' && twin?.hasAttribute('juice-press'))) return []
    const tag = document.createElement('span')
    tag.textContent = line
    at.append(tag)
    return [{ el, tag, wide: tag.offsetWidth, tall: tag.offsetHeight }]
  })
}

// Keeps each one on its element, wherever the page has been scrolled to.
function follow(): void {
  const boxes = list.map(({ el }) => el.getBoundingClientRect())
  const placed: { x: number; y: number; wide: number; tall: number }[] = []
  list.forEach(({ tag, wide, tall }, i) => {
    const { left, top, width, bottom } = boxes[i]!, seen = width && bottom > 0 && top < innerHeight
    tag.style.visibility = seen ? '' : 'hidden'
    if (!seen) return
    const x = clamp(left + IN, EDGE, innerWidth - wide - EDGE)
    let y = top < HEADER_TOP ? bottom - UNDER : top - OVER
    while (placed.some((other) => x < other.x + other.wide && x + wide > other.x && y < other.y + other.tall && y + tall > other.y)) y += STEP
    placed.push({ x, y, wide, tall })
    tag.style.transform = `translate(${x}px, ${y}px)`
  })
}

/** Listens to the switch. */
export function listenToShow(): void {
  let stop: (() => void) | null = null
  toggle($('#show'), (turned) => {
    on = turned
    stop?.()
    stop = null
    if (on) {
      relabel()
      stop = clock.add(follow, 'read')
      return
    }
    $('.labels').textContent = ''
    list = []
  })
}
