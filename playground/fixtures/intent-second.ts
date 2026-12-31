// Puts Intent's second half, drag, travel, the binder and the library on the window for the browser suite, with a
// probe fired juice that records each play, a log of every event the juices emit, and a count of box measures.
// Each test writes its own markup into the stage and then binds.
import { attach, config, use } from '../../src/index.js'
import { bind } from '../../src/dom/index.js'
import { transform } from '../../src/feedback/index.js'
import { drag, hold, intent, linger, patience, quiet, reorder, toward } from '../../src/intent/index.js'
import { travel } from '../../src/motion/index.js'

const PROBE_DURATION_MS = 200
const EMITTED = ['reorderstart', 'reordermove', 'reorder', 'reorderend', 'hold', 'holdcancel', 'active', 'inactive', 'expire', 'toward', 'quiet', 'snap']

const plays: { id: string; note: string; event?: string }[] = []
const events: string[] = []
const rejections: unknown[] = []
// Calls to getBoundingClientRect while counting.
const measures = { counting: false, count: 0 }

use(...transform, drag, travel, reorder, hold, intent, linger, toward, quiet, patience, {
  name: 'probe',
  kind: 'fired',
  defaults: { note: '', duration: PROBE_DURATION_MS },
  args: ['note'],
  reduced: 'safe',
  // Records the play.
  play(ctx, p) {
    const el = ctx.el as Element
    plays.push({ id: el.id, note: String(p.note), event: ctx.event?.type })
    return ctx.animate([{ opacity: '1' }, { opacity: '0.5' }])
  },
})

// Every juice event as "id:name", with ":from>to" for a move and ":valid" or ":invalid" for a verdict; clicks are
// logged the same way.
for (const name of EMITTED) {
  addEventListener(
    `juice:${name}`,
    (event) => {
      const detail = ((event as CustomEvent).detail ?? {}) as { from?: unknown; to?: unknown; valid?: boolean }
      const suffix = detail.from !== undefined ? `:${detail.from}>${detail.to}` : 'valid' in detail ? `:${detail.valid ? 'valid' : 'invalid'}` : ''
      events.push(`${(event.target as Element).id}:${name}${suffix}`)
    },
    true,
  )
}
addEventListener('click', (event) => events.push(`${(event.target as Element).id}:click`))

const measure = Element.prototype.getBoundingClientRect
// Counts each box measure while counting is on.
Element.prototype.getBoundingClientRect = function (this: Element) {
  if (measures.counting) measures.count++
  return measure.call(this)
}

// Resolves after the given number of animation frames.
function frames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// An element's inline value for a property, or '' when none.
function inline(id: string, property: string): string {
  return (document.getElementById(id) as HTMLElement).style.getPropertyValue(property)
}

// The ids of a list's children, in document order.
const order = (id: string) => [...document.getElementById(id)!.children].map((child) => child.id)

// Each child's left and top on the page as drawn, by id, to two places.
const tops = (id: string): Record<string, [number, number]> =>
  Object.fromEntries(
    [...document.getElementById(id)!.children].map((child) => {
      const box = measure.call(child)
      return [child.id, [Math.round(box.left * 100) / 100, Math.round(box.top * 100) / 100]]
    }),
  )

// An element's offset along y from its translate, once a frame for a number of frames.
function sample(id: string, count: number): Promise<number[]> {
  const out: number[] = []
  return new Promise((resolve) => {
    const tick = () => {
      out.push(parseFloat(inline(id, 'translate').split(' ')[1] ?? '0') || 0)
      if (out.length < count) requestAnimationFrame(tick)
      else resolve(out)
    }
    requestAnimationFrame(tick)
  })
}

// Dispatches a synthetic pointer event on an element at a point on the page.
function point(id: string, type: string, x: number, y: number, init: PointerEventInit = {}): void {
  document.getElementById(id)!.dispatchEvent(
    new PointerEvent(type, { pointerId: 1, isPrimary: true, pointerType: 'mouse', clientX: x, clientY: y, bubbles: true, cancelable: true, ...init }),
  )
}

addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))

const lib = { bind, attach, config, plays, events, rejections, measures, frames, inline, order, tops, point, sample }

declare global {
  interface Window {
    juiceSecond: typeof lib
  }
}

window.juiceSecond = lib
document.body.dataset.ready = ''
