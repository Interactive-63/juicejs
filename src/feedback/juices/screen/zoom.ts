// Zoom: scales the screen up for a moment about the viewport's centre, or about the pointer.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface ZoomParams {
  /** Added to a scale of 1. */
  amount: number
  at: 'center' | 'pointer'
  attack: number
}

// Where the pointer was when the firing came with one: a pointer or mouse event, but not a click made by a
// key, whose detail is 0.
export function pointOf(event?: Event): [number, number] | undefined {
  const e = event as MouseEvent | undefined
  if (e && 'clientX' in e && (e.type != 'click' || e.detail)) return [e.clientX, e.clientY]
}

// How far a point in the viewport lies from the centre of a box, in px: the offset that turns a scale about
// the box's centre into a scale about the point.
export function offsetFrom(box: { left: number; top: number; width: number; height: number }, [x, y]: number[]): number[] {
  return [x! - box.left - box.width / 2, y! - box.top - box.height / 2]
}

export const zoom: FiredDef<ZoomParams> = {
  name: 'zoom',
  kind: 'fired',
  defaults: { amount: 0.04, at: 'center', attack: 60, duration: 260, ease: 'ease-out', target: 'channel:screen' },
  args: ['amount', 'duration'],
  scales: ['amount'],
  motion: 'skip',
  // Scales about the pointer when asked and there is one, otherwise about the viewport's centre, measuring the
  // target once. It assumes the target turns about its own centre, the default.
  play(ctx, p) {
    const point = (p.at == 'pointer' && pointOf(ctx.event)) || [innerWidth / 2, innerHeight / 2]
    const [x, y] = offsetFrom(ctx.el.getBoundingClientRect(), point)
    return ctx.animate(
      pulse(ctx, { transform: `translate(${x}px,${y}px) scale(${1 + p.amount}) translate(${-x!}px,${-y!}px)` }, p),
    )
  },
}
