// Where on screen a firing happened: the pointer when it carries one, otherwise the centre of the target, for
// the juices that act at a point.
import type { PlayContext } from '../core/registry.js'

// Where the pointer was when the firing came with one: a pointer or mouse event, but not a click made by a
// key, whose detail is 0.
export function pointOf(event?: Event): [number, number] | undefined {
  const e = event as MouseEvent | undefined
  if (e && 'clientX' in e && (e.type != 'click' || e.detail)) return [e.clientX, e.clientY]
}

// The point an effect starts from, in the viewport: the pointer when `at` asks for it and the firing carries
// one, otherwise the centre of the target's box. None from the box of a target that has left the page.
export function emitPoint(ctx: PlayContext<any>, at: string): number[] | undefined {
  const el = ctx.el as Element
  const box = el.getBoundingClientRect()
  return (at == 'pointer' && pointOf(ctx.event)) || (el.isConnected ? [box.x + box.width / 2, box.y + box.height / 2] : undefined)
}
