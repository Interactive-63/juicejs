// The docs' menu. The page being read is open in it, with a drop that springs to the part being read. On a phone it is a
// panel under a bar that stays at the top.
import { move } from '../crate/juice'
import { plain } from './code'
import { $, $$, NARROW, root } from './page'

// How far down the window a reader is taken to be looking: a share of it, up to a most, px.
const EYES = 0.3, EYES_MOST = 240
// How near its edges the menu lets the part being read come before it scrolls, px: the search covers its top.
const MENU_TOP = 90, MENU_BOTTOM = 60
// On a phone the menu opens with this much of itself above where the reader is, px.
const MENU_ABOVE = 110

let links = new Map<string, HTMLElement>()
let marker: ReturnType<typeof move> | null = null
let current = ''

const article = () => $('.words > article')
const rowOf = (page: string) => $(`#menu [data-page="${page}"]`)

/** Opens the page being shown in the menu, and closes the one before it. */
export function turnMenu(): void {
  const { page } = article().dataset
  links.get(current)?.removeAttribute('aria-current')
  current = ''
  links = new Map()
  marker = null
  for (const row of $$('#menu [data-page]')) {
    const on = row.dataset.page == page, inner = $('.inner', row), link = $('a', row)
    if (on) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
    if (inner?.getAttribute('juice-open') != String(on)) inner?.setAttribute('juice-open', String(on))
    if (!on || !inner) continue
    links = new Map($$<HTMLAnchorElement>('a', inner).map((each) => [each.hash.slice(1), each]))
    marker = move($('.marker', inner), 'snap')
  }
}

/** Follows the reader down the page: which part is under their eyes, in the menu and in the bar. `still` puts the drop there at once. */
export function readingNow(still = false): void {
  const paper = article()
  if (!paper || !$('#menu')) return
  const parts = $$('section', paper), line = Math.min(innerHeight * EYES, EYES_MOST)
  let now = parts.findLast((each) => each.getBoundingClientRect().top < line) ?? parts[0]
  // The last part may be too short to ever reach the line
  if (parts.length && scrollY > 0 && scrollY + innerHeight > root.scrollHeight - 4) now = parts.at(-1)!
  const id = now?.id ?? ''
  if (id == current && !still) return
  links.get(current)?.removeAttribute('aria-current')
  current = id
  const link = links.get(id) ?? $('a', rowOf(paper.dataset.page!)), menu = $('#menu')
  if (links.has(id)) {
    link.setAttribute('aria-current', 'true')
    marker?.[still ? 'set' : 'to']({ y: link.offsetTop })
  }
  $('#here span').innerHTML = `${plain($('h1', paper).textContent!)}${now ? `<small>${plain($('h2', now).textContent!)}</small>` : ''}`
  if (!link.offsetHeight || NARROW.matches) return
  // Under the header the menu runs on past the bottom of the window
  const { top, bottom } = menu.getBoundingClientRect(), seen = Math.min(bottom, innerHeight), at = link.getBoundingClientRect()
  if (at.top < top + MENU_TOP || at.bottom > seen - MENU_BOTTOM) menu.scrollBy({ top: at.top - (top + seen) / 2 })
}

/** Unfolds the menu on a phone, or folds it away. On a wider window it is always there. */
export function showMenu(on: boolean): void {
  const menu = $('#menu')
  if (!menu) return
  $('#here').setAttribute('aria-expanded', String(on))
  if (!NARROW.matches) return menu.removeAttribute('juice-open')
  menu.setAttribute('juice-open', String(on))
  if (on) requestAnimationFrame(() => {
    readingNow(true)
    const row = $('#menu [aria-current=page]')
    if (row) menu.scrollTop += row.getBoundingClientRect().top - menu.getBoundingClientRect().top - MENU_ABOVE
  })
}

/** Makes the menu work, until the docs are left. */
export function startMenu(signal: AbortSignal): void {
  const nav = $('#menu nav'), here = $('#here')
  turnMenu()
  showMenu(false)
  NARROW.addEventListener('change', () => showMenu(false), { signal })
  here.addEventListener('click', () => showMenu(here.getAttribute('aria-expanded') != 'true'))
  nav.addEventListener('click', ({ target }) => (target as Element).closest('a') && showMenu(false))
  addEventListener('scroll', () => readingNow(), { passive: true, signal })
  const resized = new ResizeObserver(() => readingNow(true))
  resized.observe(nav)
  signal.addEventListener('abort', () => resized.disconnect())
}
