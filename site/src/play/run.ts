// Runs one example's code. This page is only ever shown in a sandboxed frame with no origin of its own, so what a
// reader types cannot reach the docs, their storage, their cookies or the network. It takes code once, from the page
// that holds it, and says back how tall the result is and what went wrong.
import PLOP from '../assets/plop.wav?inline'
import { going, guard } from './guard'

/** An example's code as the docs send it. `play` presses what it draws, to show a change that was just picked. */
export interface Code {
  html: string
  css: string
  js: string
  play: boolean
}

// Room round the result, px.
const PADDING = 60
// How long a change waits before it plays by itself, and how long a page that draws no frames has to say it is ready, ms.
const PLAY_AFTER = 260, READY_BY = 200

// What lets a script run on this page. Only the page's own has it, and it is passed on to the code.
const { nonce } = document.currentScript as HTMLScriptElement

// Tells the page that holds this one how it is going.
const tell = (kind: string, rest = {}) => parent.postMessage({ juiceDocs: { kind, ...rest } }, '*')

// The one sound the examples have, so that sounds({ plop: 'plop.wav' }) works here as it would on a site.
function bringSound(): void {
  const load = window.fetch
  window.fetch = (from, ...rest) => load(String(from).endsWith('plop.wav') ? PLOP : from, ...rest)
}

// Passes on whatever goes wrong from here on, and what the library warns about.
function reportFaults(): void {
  addEventListener('error', (event) => {
    event.preventDefault()
    tell('wrong', { words: event.message })
  })
  addEventListener('unhandledrejection', (event) => tell('wrong', { words: String(event.reason) }))
  document.addEventListener('securitypolicyviolation', () => tell('warned', { words: 'Code in this window cannot load or send anything.' }))
  const warn = console.warn
  console.warn = (...said) => {
    warn(...said)
    tell('warned', { words: said.filter((each) => typeof each == 'string').join(' ') })
  }
}

// Puts the code on the page as its author would have it: markup, then style, then script. `start` reads the page.
function run({ html, css, js, play }: Code, start: () => void): void {
  const result = document.querySelector<HTMLElement>('#result')
  if (css) document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  result.innerHTML = html
  if (js) {
    const names = Object.keys((window as any).juice).join(', '), own = guard(js.replace(/^import [^\n]*$/gm, ''))
    document.body.append(Object.assign(document.createElement('script'), { nonce, textContent: `{ const { ${names} } = juice\ntry { ${own}\n} catch (error) { RUNNING.wrong(error) } }` }))
  }
  // The page is read, and every line checked for anything that will not work
  start()
  new ResizeObserver(() => tell('tall', { px: Math.ceil(result.scrollHeight) + PADDING })).observe(result)
  if (play) setTimeout(() => result.querySelector<HTMLElement>('[juice-click], [data-juice-click]')?.click(), PLAY_AFTER)
  let ready = false
  const say = () => {
    if (!ready) tell('ready')
    ready = true
  }
  requestAnimationFrame(say)
  // A tab in the background draws no frames
  setTimeout(say, READY_BY)
}

/** Waits for the code this frame is to run, once. `start` has the library read the page. */
export function listen(start: () => void): void {
  const home = new URL(location.href).origin
  bringSound()
  // What the code itself calls: each loop asks to go on, and a mistake is caught here because Safari hides what went
  // wrong in a frame like this one.
  Object.assign(window, { RUNNING: { going, wrong: (error: unknown) => tell('wrong', { words: String(error) }) } })
  // A form here has nowhere to go. One in a dialog closes it, as it would anywhere.
  addEventListener('submit', (event) => (event.target as HTMLFormElement).method != 'dialog' && event.preventDefault())

  let taken = false
  addEventListener('message', ({ source, origin, data }) => {
    // Nothing runs while this page has an origin, which is what the sandbox takes away: opened on its own, or framed
    // by a site that left the sandbox off, it does nothing. Only a page of this site that holds it may send code, and
    // only once.
    if (self.origin !== 'null' || taken || parent === window || source !== parent || origin !== home) return
    const code = data?.juiceDocs
    if (typeof code?.html != 'string') return
    taken = true
    reportFaults()
    run(code, start)
  })
  // Asked for once the whole page is read, so a fault in anything the host added to it is over before the code is here
  addEventListener('DOMContentLoaded', () => tell('waiting'))
}
