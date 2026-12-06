// near: hands the author's CSS how close the pointer is, 0 to 1, and from which side, measured against the
// element's resting box so a juice that moves it never chases itself. Mouse and pen only; keyboard focus is 1.
import type { AttachApi, AttachedDef } from '../core/registry.js'
import { disabled, HOVERING, short, unit } from './shared.js'

// How far from the element's edge the pointer starts to count as near, in px.
export const NEAR_RADIUS = 80

/** How near, 0 to 1; the side, -1 to 1 on each axis; and the pointer's offset from the centre in px. */
export type Nearness = (near: number, x: number, y: number, dx: number, dy: number) => void

// Calls fn on the clock each frame the pointer is within `radius` of an element's resting box, once with
// zeros as it leaves, and with 1 while the element has keyboard focus. Shared by near, magnetic and tilt;
// returns its stop.
export function nearness(el: Element, radius: number, api: AttachApi, fn: Nearness): () => void {
  let frame: (() => void) | undefined
  let focused = false

  // How near the pointer is now, with its side and offset; all zeros when out of range.
  const measure = (): Parameters<Nearness> => {
    const box = api.rect(el)
    const { x, y, type } = api.pointer
    const dx = x - (box.left + box.width / 2)
    const dy = y - (box.top + box.height / 2)
    const gap = Math.hypot(Math.max(0, Math.abs(dx) - box.width / 2), Math.max(0, Math.abs(dy) - box.height / 2))
    const near = HOVERING.includes(type) && !disabled(el) ? Math.max(0, 1 - gap / radius) : 0
    return near ? [near, unit(dx / (box.width / 2 + radius)), unit(dy / (box.height / 2 + radius)), dx, dy] : [0, 0, 0, 0, 0]
  }

  // One frame in range: hands on the values, and leaves the clock once they fall to zero.
  const tick = () => {
    const values = measure()
    fn(...values)
    if (!values[0]) {
      frame?.()
      frame = undefined
    }
  }

  // The pointer or the page moved: comes onto the clock if the pointer is now in range.
  const wake = () => {
    if (!focused && !frame && measure()[0]) frame = api.clock.add(tick)
  }

  // Keyboard focus counts as touching it; losing focus hands back to the pointer.
  const focus = (event: Event) => {
    if (event.type == 'focus') {
      if (!el.matches(':focus-visible') || disabled(el)) return
      focused = true
      frame?.()
      frame = undefined
      fn(1, 0, 0, 0, 0)
    } else if (focused) {
      focused = false
      fn(0, 0, 0, 0, 0)
      wake()
    }
  }

  const unsubscribe = api.pointer.subscribe(wake)
  el.addEventListener('focus', focus)
  el.addEventListener('blur', focus)
  return () => {
    unsubscribe()
    frame?.()
    el.removeEventListener('focus', focus)
    el.removeEventListener('blur', focus)
  }
}

export const near: AttachedDef<{ radius: number }> = {
  name: 'near',
  kind: 'attached',
  layer: 'intent',
  defaults: { radius: NEAR_RADIUS },
  args: ['radius'],
  reduced: 'same',

  // Hands --juice-near, --juice-near-x and --juice-near-y to CSS.
  attach: (el, p, api) =>
    nearness(el, p.radius, api, (value, x, y) => {
      api.setVar(el, 'near', short(value))
      api.setVar(el, 'near-x', short(x))
      api.setVar(el, 'near-y', short(y))
    }),
}
