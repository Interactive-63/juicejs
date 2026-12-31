// Puts the Motion juices, drag, the binder and the library on the window for the browser suite, with a log of
// every event the juices emit and a count of each juice's attaches. Each test writes its own markup into the
// stage and then binds.
import { attach, clock, config, feel, use } from '../../src/index.js'
import type { AttachedDef } from '../../src/core/registry.js'
import { bind } from '../../src/dom/index.js'
import { transform } from '../../src/feedback/index.js'
import { drag } from '../../src/intent/index.js'
import { become, follow, open, smooth, travel } from '../../src/motion/index.js'
import { frames } from '../frames.js'

const EMITTED = ['travel', 'open', 'close', 'become', 'snap']

const events: string[] = []
const rejections: unknown[] = []
const attaches: Record<string, number> = {}

// Counts each attach of a juice, so a test can tell a change of value from an attach.
const counted = (def: AttachedDef<any>): AttachedDef<any> => ({
  ...def,
  attach(el, p, api) {
    attaches[def.name] = (attaches[def.name] ?? 0) + 1
    return def.attach(el, p, api)
  },
})

use(...transform, drag, ...[travel, open, become, smooth, follow].map(counted))

for (const name of EMITTED) {
  addEventListener(`juice:${name}`, (event) => events.push(`${(event.target as Element).id}:${name}`), true)
}
addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))

// Steps the manual clock by `ms` the given number of times.
function step(count = 1, ms = 16): void {
  for (let i = 0; i < count; i++) clock.step(ms)
}

// Steps the manual clock until nothing is subscribed, at most `limit` times. Returns the steps taken.
function rest(limit = 600, ms = 16): number {
  let count = 0
  while (clock.running && count < limit) {
    clock.step(ms)
    count++
  }
  return count
}

// An element's box on screen as [left, top, width, height].
function box(id: string): number[] {
  const { left, top, width, height } = document.getElementById(id)!.getBoundingClientRect()
  return [left, top, width, height]
}

// An element's inline value for a property, or '' when none.
function inline(id: string, property: string): string {
  return (document.getElementById(id) as HTMLElement).style.getPropertyValue(property)
}

// Runs fn and returns how often each element was measured while it ran: its box read or its content's height asked for.
async function measured(fn: () => unknown): Promise<Map<Element, number>> {
  const counts = new Map<Element, number>()
  const count = (el: Element) => counts.set(el, (counts.get(el) ?? 0) + 1)
  const box = Element.prototype.getBoundingClientRect
  const height = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!
  Element.prototype.getBoundingClientRect = function (this: Element) {
    count(this)
    return box.call(this)
  }
  Object.defineProperty(Element.prototype, 'scrollHeight', {
    ...height,
    get(this: Element) {
      count(this)
      return height.get!.call(this)
    },
  })
  try {
    await fn()
  } finally {
    Element.prototype.getBoundingClientRect = box
    Object.defineProperty(Element.prototype, 'scrollHeight', height)
  }
  return counts
}

// Every style, data-juice-* state and --juice-* property left on the stage's elements.
function leftovers(): string[] {
  return [...document.querySelectorAll('#stage *')].flatMap((el) => [
    ...[...el.attributes].filter((a) => a.name == 'style' || (a.name.startsWith('data-juice-') && a.name != 'data-juice-seen')).map((a) => `${el.id || el.tagName}[${a.name}=${a.value}]`),
  ])
}

const lib = { bind, attach, config, clock, feel, events, rejections, attaches, frames, step, rest, box, inline, measured, leftovers }

declare global {
  interface Window {
    juiceMotion: typeof lib
  }
}

window.juiceMotion = lib
document.body.dataset.ready = ''
