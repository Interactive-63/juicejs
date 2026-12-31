// Where the visitor's mouse is, and which pieces it is really on.
import { crate, root } from './page'
import { pieces, state } from './state'
import type { Thing } from './types'

// Follows the mouse, and ends the hover of a piece it has left.
export function watchMouse() {
  addEventListener('pointermove', (e) => (state.mouse = { x: e.clientX, y: e.clientY }), true)
  addEventListener('pointerdown', (e) => (state.mouse = { x: e.clientX, y: e.clientY }), true)

  // A piece stays hovered while a juice moves or hides it from under the mouse, so the mouse's own moves end it.
  addEventListener('pointermove', (e) => {
    for (const p of pieces) if (p.over && !p.el.matches(':hover, :focus-visible') && !rests(p, e)) p.hover(false)
    // What sits on an opened piece counts as the piece.
    const { open } = state
    if (open && !open.over && e.pointerType != 'touch' && open.demo?.contains(e.target as Node)) open.hover(true)
  }, true)
  root.addEventListener('pointerleave', () => pieces.forEach((p) => p.over && !p.el.matches(':focus-visible') && p.hover(false)))
}

const probe = document.createElement('canvas').getContext('2d')
// Whether a point in the window is on a piece where it rests, wherever a juice has it just now.
export function rests({ shape }: Thing, { clientX, clientY }: MouseEvent): boolean {
  const box = crate.getBoundingClientRect()
  return !!shape && probe.isPointInPath(new Path2D(shape.path), clientX - box.left - shape.l, clientY - box.top - shape.t)
}
