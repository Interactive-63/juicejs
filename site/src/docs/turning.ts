// Turning from one page to another without loading it whole, so the header and the menu stay and can move. Every page is
// one of its own as well: a link opened in another tab, or with scripts off, goes to the same place.
import { play } from '../crate/juice'
import { elsewhere, turns } from '../data/address'
import { startExamples } from './examples'
import { startFades } from './fades'
import { startFiles } from './files'
import { idOf } from './hash'
import { relabel } from './labels'
import { startLists } from './lists'
import { readingNow, startMenu, turnMenu } from './menu'
import { $, $$, after } from './page'
import { startSearch } from './search'
import { markWay } from './way'

// How long the pointer rests on a link before its page is fetched, and how long after the last scroll the place is kept, ms.
const MEANT = 70, SETTLED = 120

const pages = new Map<string, Promise<Document>>()
// Ends whatever the view, or the page of the docs in it, started.
let viewEnds = new AbortController(), pageEnds = new AbortController()
let path = '', scrolled = 0
let latest: object

const viewOf = (page: Document) => $('main', page).id

// A page as it is sent, fetched once. The path is joined to this site's own address, since one that starts with two
// slashes would by itself name another site, and what is fetched here is put in the page.
function fetched(at: string): Promise<Document> {
  let page = pages.get(at)
  if (!page) {
    page = fetch(location.origin + at)
      .then((answer) => (answer.ok ? answer.text() : Promise.reject(answer.status)))
      .then((text) => new DOMParser().parseFromString(text, 'text/html'))
    page.catch(() => pages.delete(at))
    pages.set(at, page)
  }
  return page
}

// Starts what is on the page.
function startPage(): void {
  pageEnds = new AbortController()
  markWay(document)
  startExamples(pageEnds.signal)
  startLists()
  if ($('.explorer')) startFiles(pageEnds.signal)
  startFades(pageEnds.signal)
}

// Starts what stays while pages of the docs are turned.
function startView(): void {
  viewEnds = new AbortController()
  if ($('#menu')) startMenu(viewEnds.signal)
  startSearch((address) => go(new URL(address, location.origin)))
}

// Puts a fetched page in place of the one being shown.
function swap(page: Document): void {
  const lost = $('main').contains(document.activeElement), docs = viewOf(page) == 'page-docs' && viewOf(document) == 'page-docs'
  pageEnds.abort()
  document.title = page.title
  const replace = (at: string) => $(at).replaceWith(document.importNode($(at, page), true))
  if (docs) {
    replace('.words')
    turnMenu()
  } else {
    viewEnds.abort()
    replace('#header-find')
    replace('main')
    startView()
    for (const link of $$('.nav a')) {
      if (`page-${link.dataset.view}` == viewOf(page)) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
  }
  startPage()
  // A screen reader is told what the new page is, once. Where what had the focus has gone with the old page, the focus
  // moves to the new name and that is read. Otherwise it stays where it is and the name is said from the side.
  const title = $('h1'), gone = lost && !$('main').contains(document.activeElement)
  $('#turned').textContent = gone ? '' : title.textContent
  if (!gone) return
  title.tabIndex = -1
  title.focus({ preventScroll: true })
}

// Scrolls to where an address leads: a place that was kept, a part of the page, or its top. Something smaller than a
// part is marked, since it is not at the top of the window.
function land(hash: string, y?: number): void {
  const part = hash && document.getElementById(idOf(hash))
  if (y != null) scrollTo(0, y)
  else if (part) {
    const whole = part.matches('section')
    part.scrollIntoView({ block: whole ? 'start' : 'center' })
    if (!whole) play('tint(#ff9e2c, duration:900)', part)
  } else scrollTo(0, 0)
  readingNow(true)
  relabel()
}

// Has the browser load an address whole. Going back has already put it in the bar, where asking for it does nothing if
// it names a part of the page.
const leave = (to: URL) => (to.href == location.href ? location.reload() : location.assign(to))

// Shows what an address names, when it is a page that turns. Any other is left to the browser. `arrive` runs just
// before the page changes.
async function show(to: URL, { y, arrive }: { y?: number; arrive?: () => void } = {}): Promise<void> {
  const asked = (latest = {})
  let page: Document | undefined
  if (to.pathname != path) {
    if (!turns(to.pathname)) return leave(to)
    try {
      page = await fetched(to.pathname)
    } catch {
      // The browser may manage it, and says what is wrong if not
      leave(to)
      return
    }
    // Something else was asked for while it came
    if (asked != latest) return
  }
  clearTimeout(scrolled)
  arrive?.()
  path = to.pathname
  if (page) swap(page)
  land(to.hash, y)
}

// Keeps how far down the page the reader is, for when they come back to it.
const remember = () => history.replaceState({ y: scrollY }, '')

/** Goes to one of these pages. */
export function go(to: URL): void {
  show(to, {
    arrive() {
      remember()
      if (to.href != location.href) history.pushState(null, '', to)
    },
  })
}

// The link an event is on, when it leads to one of these pages.
function linkAt({ target }: Event): HTMLAnchorElement | null {
  const link = (target as Element).closest?.<HTMLAnchorElement>('a[href]')
  return link && link.origin == location.origin && !link.target && turns(link.pathname) ? link : null
}

// Has the skip link take the focus past the header and the menu. It is handled on the link itself, so it is over before
// the links that turn pages are asked.
function listenToSkip(): void {
  $('.skip').addEventListener('click', (event) => {
    event.preventDefault()
    const to = $('main article') ?? $('main')
    to.tabIndex = -1
    to.focus({ preventScroll: true })
    to.scrollIntoView()
  })
}

/** Listens to the links and to the browser's own buttons. */
export function listenToLinks(): void {
  listenToSkip()
  document.addEventListener('click', (event) => {
    const link = linkAt(event)
    if (!link || event.defaultPrevented || event.button || elsewhere(event)) return
    event.preventDefault()
    go(new URL(link.href))
  })
  // A page is fetched as soon as it looks wanted, so that it is there by the press
  let resting = 0
  document.addEventListener('pointerover', (event) => {
    clearTimeout(resting)
    const link = linkAt(event)
    if (link && link.pathname != path) resting = after(MEANT, () => void fetched(link.pathname).catch(() => {}))
  })
  addEventListener('popstate', ({ state }) => {
    clearTimeout(scrolled)
    show(new URL(location.href), { y: state?.y })
  })
  addEventListener('scroll', () => {
    clearTimeout(scrolled)
    scrolled = after(SETTLED, remember)
  }, { passive: true })
}

/** Starts the page that was loaded, at the place its address names or the one the reader left. */
export function startHere(): void {
  history.scrollRestoration = 'manual'
  path = location.pathname
  startView()
  startPage()
  const y = history.state?.y
  if (y != null || location.hash) land(location.hash, y)
  else readingNow(true)
}
