// edge: tells the author's CSS which edge the pointer came in by and left by, and where it crossed, so a fill
// can grow from the side it was entered and leave by the side it was left. Mouse and pen only; keyboard focus
// counts as in from the centre.
import type { AttachedDef } from '../core/registry.js'
import { disabled, HOVERING, short } from './shared.js'

const EDGES = ['top', 'right', 'bottom', 'left']

// Where the segment from a point outside a box to one inside first meets it, as 0 to 1 across the box. When
// the first point is not outside, or the segment misses, the second point's place in the box is used.
export function crossing(box: DOMRectReadOnly, ax: number, ay: number, bx: number, by: number): [number, number] {
  let t = 0
  if (ax < box.left) t = Math.max(t, (box.left - ax) / (bx - ax))
  if (ax > box.right) t = Math.max(t, (box.right - ax) / (bx - ax))
  if (ay < box.top) t = Math.max(t, (box.top - ay) / (by - ay))
  if (ay > box.bottom) t = Math.max(t, (box.bottom - ay) / (by - ay))
  const [x, y] = t > 0 && t <= 1 ? [ax + (bx - ax) * t, ay + (by - ay) * t] : [bx, by]
  const across = (value: number, from: number, size: number) => Math.max(0, Math.min(1, (value - from) / size || 0))
  return [across(x, box.left, box.width), across(y, box.top, box.height)]
}

// The edge nearest a point given as 0 to 1 across a box, by distance on the page.
export function nearestEdge(box: DOMRectReadOnly, x: number, y: number): string {
  const distances = [y * box.height, (1 - x) * box.width, (1 - y) * box.height, x * box.width]
  return EDGES[distances.indexOf(Math.min(...distances))]!
}

export const edge: AttachedDef<Record<string, never>> = {
  name: 'edge',
  kind: 'attached',
  layer: 'intent',
  defaults: {},
  reduced: 'same',

  attach(el, _p, api) {
    let over = false
    let focused = false

    // Marks where it was entered or left, clearing the other side's edge.
    const mark = (into: boolean, x: number, y: number, side: string) => {
      const which = into ? 'in' : 'out'
      api.setVar(el, `${which}-x`, short(x))
      api.setVar(el, `${which}-y`, short(y))
      api.setState(el, which, side)
      api.setState(el, into ? 'out' : 'in', false)
    }

    // The pointer crossed the edge. The shared pointer still holds the position before this event, so the
    // segment between them gives the crossing even for an entry so fast it lands deep inside. A pointer that has
    // left the window has no position, so the event's own point stands for both ends.
    const cross = (event: PointerEvent) => {
      if (!HOVERING.includes(event.pointerType) || disabled(el)) return
      const into = event.type == 'pointerenter'
      const box = api.rect(el)
      const last = Number.isFinite(api.pointer.x) ? api.pointer : { x: event.clientX, y: event.clientY }
      const [ax, ay, bx, by] = into
        ? [last.x, last.y, event.clientX, event.clientY]
        : [event.clientX, event.clientY, last.x, last.y]
      const [x, y] = crossing(box, ax, ay, bx, by)
      over = into
      mark(into, x, y, nearestEdge(box, x, y))
    }

    // Keyboard focus is in from the centre; losing it, with the pointer away, is out through the centre.
    const focus = (event: FocusEvent) => {
      if (event.type == 'focus') {
        if (!el.matches(':focus-visible') || disabled(el)) return
        focused = true
        mark(true, 0.5, 0.5, 'centre')
      } else if (focused) {
        focused = false
        if (!over) mark(false, 0.5, 0.5, 'centre')
      }
    }

    const own: [string, (event: any) => void][] = [
      ['pointerenter', cross],
      ['pointerleave', cross],
      ['focus', focus],
      ['blur', focus],
    ]
    // Subscribing keeps the shared pointer's last position current.
    api.pointer.subscribe(() => {})
    own.forEach(([type, fn]) => el.addEventListener(type, fn))
    return () => own.forEach(([type, fn]) => el.removeEventListener(type, fn))
  },
}
