// The pass-list table's page: every juice registered, a tenth of the duration and quick springs, with helpers that
// play each fired juice and attach each attached one in the same way, and record what each leaves on the page.
import { attach, blend, clock, config, feel, play, use, type FiredDef } from '../../src/index.js'
import { lookup } from '../../src/core/registry.js'
import { appearance, audio, flow, haptics, particles, screen, text, timing, transform } from '../../src/feedback/index.js'
import { particles as liveParticles } from '../../src/feedback/juices/particles/emit.js'
import { drag, edge, hold, intent, linger, magnetic, near, patience, press, quiet, reorder, tilt, toward } from '../../src/intent/index.js'
import { become, follow, open, smooth, travel } from '../../src/motion/index.js'

const DURATION_SCALE = 0.1
const QUICK_SPRING = { response: 80, bounce: 0 }
// How long a check waits for something it started to be gone: the particle canvas lingers a second.
const GONE_WITHIN_FRAMES = 150
const FIFTY = 50
// The dispatched hand: its pointer, where it starts outside the element, how far and in how many moves it drags,
// how long it holds still, and how long everything is given to end after it has gone.
const HAND_POINTER_ID = 5
const HAND_OUTSIDE_PX = 30
const HAND_DRAG_PX = 40
const HAND_STEPS = 6
const HAND_STILL_MS = 120
const HAND_REST_MS = 600
const EVENTS = ['press', 'release', 'hold', 'holdcancel', 'dragstart', 'snap', 'dragend', 'reorderstart', 'reordermove', 'reorder', 'reorderend', 'active', 'inactive', 'expire', 'toward', 'quiet', 'open', 'close', 'travel', 'become']

const stage = document.querySelector<HTMLElement>('#stage')!
const plays: Record<string, number> = {}
const events: string[] = []
const rejections: string[] = []

// Counts each play of a fired juice, so a check can tell one that played from one the runtime skipped.
const counted = (def: FiredDef<any>): FiredDef<any> => ({
  ...def,
  play(ctx, p) {
    plays[def.name] = (plays[def.name] ?? 0) + 1
    return def.play(ctx, p)
  },
})

const FIRED = [...transform, ...appearance, ...screen, ...timing, ...audio, ...haptics, ...particles, ...text, ...flow]
use(...FIRED.map(counted), travel, open, become, smooth, follow, press, drag, reorder, hold, edge, near, magnetic, tilt, intent, linger, toward, quiet, patience)
config({ durationScale: DURATION_SCALE })
feel({ press: QUICK_SPRING, snap: QUICK_SPRING, travel: QUICK_SPRING, open: QUICK_SPRING, follow: QUICK_SPRING })
for (const name of EVENTS) addEventListener(`juice:${name}`, (event) => events.push(`${(event.target as Element).id}:${name}`), true)
addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))

// What each fired juice needs to do anything: the required settings, and short particle lives.
const FIRED_PARAMS: Record<string, Record<string, unknown>> = {
  event: { name: 'pass-list' },
  toggleClass: { class: 'pass-list' },
  setVar: { name: 'pass-list', value: '1' },
  call: { fn: () => {} },
  sound: { src: 'pass-list.wav' },
  countUp: { to: 20 },
  roll: { to: 20 },
  burst: { life: 100 },
  confetti: { life: 100 },
  sparks: { life: 100 },
}

// Each attached juice's markup in the stage, the element it goes on, the one a pointer works on, and its settings.
const ATTACHED: Record<string, { markup: (off: string) => string; params?: Record<string, unknown>; at?: string }> = {
  travel: { markup: (off) => `<ul id="el" class="list" ${off}><li>1</li><li>2</li><li>3</li></ul>` },
  open: { markup: (off) => `<div id="el" class="panel" ${off}><p>Content</p></div>` },
  become: { markup: (off) => `<div id="el" class="card" ${off}></div>`, params: { name: 'pass-list' } },
  smooth: { markup: (off) => `<progress id="el" max="100" value="10" data-value="10" ${off}></progress>` },
  follow: { markup: (off) => `<div id="target" class="dot"></div><div id="el" class="dot" ${off}></div>`, params: { target: '#target' } },
  press: { markup: (off) => `<button id="el" ${off ? 'disabled' : ''}>Press</button>` },
  drag: { markup: (off) => `<div class="track"><button id="el" class="knob" ${off ? 'disabled' : ''}></button></div>`, params: { axis: 'x', snap: 'start, end' } },
  reorder: {
    markup: (off) => `<ul id="el" class="list" ${off}><li id="grip" tabindex="0">1</li><li tabindex="0">2</li><li tabindex="0">3</li></ul>`,
    at: 'grip',
  },
  hold: { markup: (off) => `<button id="el" ${off ? 'disabled' : ''}>Hold</button>` },
  edge: { markup: (off) => `<div id="el" class="card" ${off}></div>` },
  near: { markup: (off) => `<div id="el" class="card" ${off}></div>` },
  magnetic: { markup: (off) => `<div id="el" class="card" ${off}></div>` },
  tilt: { markup: (off) => `<div class="perspective"><div id="el" class="card" ${off}></div></div>` },
  intent: { markup: (off) => `<div id="el" class="card" ${off}></div>` },
  linger: { markup: (off) => `<div id="el" class="card" ${off}></div>`, params: { life: 60 } },
  toward: { markup: (off) => `<div id="el" class="card" ${off}></div>` },
  quiet: { markup: (off) => `<input id="el" required ${off ? 'disabled' : ''} />` },
  patience: { markup: (off) => `<div id="el" class="card" aria-busy="true" ${off}></div>` },
}

let detach: (() => void) | undefined

// Resolves after the given number of animation frames.
function frames(count = 1): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// Resolves once the predicate holds, checking each frame, or after the given number of frames.
async function until(predicate: () => boolean, limit = GONE_WITHIN_FRAMES): Promise<boolean> {
  for (let i = 0; i < limit && !predicate(); i++) await frames(1)
  return predicate()
}

// Resolves after `ms` of frames.
async function wait(ms: number): Promise<void> {
  const end = (document.timeline.currentTime as number) + ms
  await until(() => (document.timeline.currentTime as number) >= end, Infinity)
}

// An element's attributes, inline style included, as one sorted line.
const attributesOf = (el: Element) => [...el.attributes].map(({ name, value }) => `${name}=${value}`).sort().join(' ')

// Everything in the stage as the author's markup and inline style show it, one line per element, sorted so a
// reordering of children reads the same. With `loose`, the inline declarations are read in name order and an empty
// style attribute as none, since neither changes what the element shows.
function stageNow(loose = false): string[] {
  return [...stage.querySelectorAll('*')]
    .map((el) => {
      if (!loose) return `${el.tagName} ${attributesOf(el)}`
      const style = (el.getAttribute('style') ?? '').split(';').map((part) => part.trim()).filter(Boolean).sort().join('; ')
      const others = [...el.attributes].filter(({ name }) => name != 'style').map(({ name, value }) => `${name}=${value}`)
      return `${el.tagName} ${[...others, ...(style ? [`style=${style}`] : [])].sort().join(' ')}`
    })
    .sort()
}

// A box carrying an authored inline transform, filter and opacity, and a number for the text juices.
function makeBox(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'box'
  el.style.cssText = 'transform: rotate(4deg); filter: saturate(1.5); opacity: 0.9'
  el.textContent = '12'
  stage.append(el)
  return el
}

// A fired juice's spec as the table plays it.
const firedSpec = (name: string) => [{ type: name, ...FIRED_PARAMS[name] }]

// What a fired juice leaves: the element, the screen and the body before and after one run, and every node it added
// outside the element, with whether readers skip it and clicks pass through it.
async function firedLeaves(name: string) {
  const el = makeBox()
  const screenEl = document.querySelector('.screen')!
  const look = () => ({ el: attributesOf(el), text: el.textContent, screen: attributesOf(screenEl), body: document.body.children.length })
  const before = look()
  const added: { node: string; hidden: boolean; unclickable: boolean }[] = []
  const watcher = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType != 1 || el.contains(node)) continue
        const child = node as Element
        added.push({
          node: child.tagName,
          hidden: !!child.closest('[aria-hidden="true"]'),
          unclickable: getComputedStyle(child).pointerEvents == 'none',
        })
      }
    }
  })
  watcher.observe(document.body, { childList: true, subtree: true })
  const run = play(firedSpec(name), el)
  await run.finished
  await until(() => document.body.children.length == before.body && !document.getAnimations().length)
  watcher.disconnect()
  const after = look()
  el.remove()
  return { before, after, added, left: document.getAnimations().length }
}

// Fifty firings of one blend inside a second on one element: the animations and particles of one run, of the
// fifty, and of none once the last run has ended.
async function firedFifty(name: string) {
  const el = makeBox()
  const once = blend(firedSpec(name))
  const single = once.play(el)
  const one = { animations: document.getAnimations().length, particles: liveParticles.length }
  await single.finished
  await until(() => !document.getAnimations().length && !liveParticles.length)
  const many = blend(firedSpec(name))
  let last = many.play(el)
  for (let i = 1; i < FIFTY; i++) {
    last = many.play(el)
    if (i % 10 == 9) await frames(1)
  }
  const during = { animations: document.getAnimations().length, particles: liveParticles.length }
  await last.finished
  const gone = await until(() => !document.getAnimations().length && !liveParticles.length && !document.querySelector('body > canvas'))
  el.remove()
  return { one, during, gone }
}

// Plays a fired juice and takes its element off the page a frame later.
async function firedRemoved(name: string): Promise<void> {
  const el = makeBox()
  const run = play(firedSpec(name), el)
  await frames(1)
  el.remove()
  await run.finished
  await frames(2)
}

// Under reduced motion: whether a fired juice played, and how many animations the page had straight after.
async function firedReduced(name: string) {
  const el = makeBox()
  const before = plays[name] ?? 0
  config({ reducedMotion: 'on' })
  const run = play(firedSpec(name), el)
  const animations = document.getAnimations().length
  config({ reducedMotion: 'off' })
  run.cancel()
  await frames(1)
  el.remove()
  return { played: (plays[name] ?? 0) > before, animations }
}

// A blend naming a juice nobody registered, beside a pop: the animations it made.
function missingInBlend(): number {
  const el = makeBox()
  const run = play([{ type: 'notRegistered' }, { type: 'pop' }], el)
  const count = el.getAnimations().length
  run.cancel()
  el.remove()
  return count
}

// Fills the stage with an attached juice's markup, disabled when asked, and returns the id a pointer works on.
function setup(name: string, disabled = false): string {
  detach?.()
  detach = undefined
  events.length = 0
  stage.innerHTML = ATTACHED[name]!.markup(disabled ? 'aria-disabled="true"' : '')
  return ATTACHED[name]!.at ?? 'el'
}

// Attaches the juice to the stage's element with its settings.
function attachIt(name: string): void {
  detach = attach(document.getElementById('el')!, name, ATTACHED[name]!.params)
}

// Gives the juices that answer the page rather than the hand a change to answer, and puts it back.
async function poke(name: string): Promise<void> {
  const el = document.getElementById('el')
  if (!el) return
  if (name == 'travel') el.prepend(el.lastElementChild!)
  if (name == 'open') el.setAttribute('data-juice-open', 'false')
  if (name == 'smooth') el.setAttribute('data-value', '60')
  await wait(100)
  if (name == 'travel') el.append(el.firstElementChild!)
  if (name == 'open') el.removeAttribute('data-juice-open')
  if (name == 'smooth') el.setAttribute('data-value', '10')
}

// A hand made of dispatched pointer events of one pointer type: it comes in from the left, presses, drags along,
// holds still, lets go, leaves and presses the page elsewhere; a field is typed in first. Returns the events the
// juices emitted and the name of every state attribute and inline property seen in the stage on any frame, so the
// same hand with another pointer type can be compared with it. The drag runs along x, or down the page when asked.
async function hand(id: string, pointerType: string, down = false): Promise<{ events: string[]; seen: string[] }> {
  const el = document.getElementById(id) as HTMLElement
  const seen = new Set<string>()
  let sampling = true
  const sample = () => {
    for (const node of stage.querySelectorAll<HTMLElement>('*')) {
      for (const { name } of node.attributes) if (name.startsWith('data-juice-')) seen.add(name)
      for (const name of node.style) seen.add(name)
    }
    if (sampling) requestAnimationFrame(sample)
  }
  sample()
  const { left, top, width, height } = el.getBoundingClientRect()
  const [x, y] = [left + width / 2, top + height / 2]
  // Dispatches one pointer event; enter and leave do not bubble, as the browser's own do not.
  const fire = (target: EventTarget, kind: string, clientX: number, clientY: number, buttons = 0) =>
    target.dispatchEvent(
      new PointerEvent(kind, {
        pointerId: HAND_POINTER_ID,
        pointerType,
        isPrimary: true,
        clientX,
        clientY,
        buttons,
        button: kind == 'pointerdown' || kind == 'pointerup' ? 0 : -1,
        bubbles: !/enter|leave/.test(kind),
        cancelable: true,
        composed: true,
      }),
    )
  fire(document.body, 'pointermove', left - HAND_OUTSIDE_PX, y)
  fire(el, 'pointerover', x, y)
  fire(el, 'pointerenter', x, y)
  fire(el, 'pointermove', x, y)
  await frames(2)
  if (el instanceof HTMLInputElement) {
    el.focus()
    el.value = 'a'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  fire(el, 'pointerdown', x, y, 1)
  for (let step = 1; step <= HAND_STEPS; step++) {
    const along = (HAND_DRAG_PX * step) / HAND_STEPS
    fire(el, 'pointermove', down ? x : x + along, down ? y + along : y, 1)
    await frames(1)
  }
  await wait(HAND_STILL_MS)
  fire(el, 'pointerup', down ? x : x + HAND_DRAG_PX, down ? y + HAND_DRAG_PX : y)
  fire(el, 'pointerout', x + width * 2, y + height * 2)
  fire(el, 'pointerleave', x + width * 2, y + height * 2)
  fire(document.body, 'pointermove', x + width * 2, y + height * 2)
  fire(document.body, 'pointerdown', 1, 1, 1)
  fire(document.body, 'pointerup', 1, 1)
  await wait(HAND_REST_MS)
  sampling = false
  return { events: [...events], seen: [...seen].sort() }
}

// Detaches the juice on the stage, if any.
function detachIt(): void {
  detach?.()
  detach = undefined
}

// A juice's reduced motion class: a fired juice's motion, or an attached juice's reduced.
function classOf(name: string): string {
  const def = lookup(name)!
  return def.kind == 'fired' ? def.motion : def.reduced
}

// An element's box on screen.
function boxOf(id: string): { x: number; y: number; width: number; height: number } {
  const { left, top, width, height } = document.getElementById(id)!.getBoundingClientRect()
  return { x: left, y: top, width, height }
}

const lib = {
  clock,
  config,
  events,
  rejections,
  frames,
  wait,
  stageNow,
  firedLeaves,
  firedFifty,
  firedRemoved,
  firedReduced,
  missingInBlend,
  setup,
  attachIt,
  poke,
  hand,
  detachIt,
  classOf,
  boxOf,
}

declare global {
  interface Window {
    juicePass: typeof lib
  }
}

window.juicePass = lib
// The screen juices' overlay is made on first use and kept for reuse, so it is made before any check counts the
// body's children.
play([{ type: 'screenFlash', amount: 0, duration: 0 }])
document.body.dataset.ready = ''
