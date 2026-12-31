// reorder: drag to reorder a list's rows. A row lifts under the pointer or by keys, the others make room as it
// passes, and on the drop its node moves and every row lands from where it was drawn. The list keeps its rows as
// travel does, so rows the host adds, removes or puts in order move too.
import type { AttachedDef } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { measure } from '../motion/rect.js'
import { keep, type Point } from '../motion/travel.js'
import { gesture } from './drag.js'
import { companion, disabled } from './shared.js'
import { resist } from './velocity.js'

// How long a touch on a row with no handle must be held still before it lifts, so a scroll is never taken over.
export const REORDER_TOUCH_DELAY = 250
// How near a scroll container's edge the lifted row's pointer starts it scrolling, in px, and the speed at the
// edge itself, in px a second, rising from 0 at the start of that band.
export const REORDER_SCROLL_EDGE = 48
export const REORDER_SCROLL_SPEED = 800
// What a press inside a row is left to, unless it is inside the row's handle.
const FIELDS = 'input,select,textarea'
const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])'
// Each arrow's step along its axis, towards the end of the page (1) or its start (-1).
const STEPS: Record<string, [axis: string, step: number]> = {
  ArrowUp: ['y', -1],
  ArrowDown: ['y', 1],
  ArrowLeft: ['x', -1],
  ArrowRight: ['x', 1],
}
const ZERO: Point = [0, 0]

/** A row's extent along the list's flow, where it starts and where it ends, rising towards the list's end. */
export type Span = [start: number, end: number]

// The rows' extents along the flow, from their boxes. Along x on a right to left page the flow runs leftwards,
// so the extents are negated.
export function spans(boxes: Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>[], axis: string, rtl?: boolean): Span[] {
  return boxes.map((box) => (axis != 'x' ? [box.top, box.bottom] : rtl ? [-box.right, -box.left] : [box.left, box.right]))
}

// The place a lifted row has reached: how many of the other rows' midpoints its centre has passed.
export const place = (rows: Span[], from: number, centre: number): number =>
  rows.filter(([start, end], i) => i != from && (start + end) / 2 < centre).length

// The room each row makes for the lifted row: its size and the spacing to its neighbour.
export function room(rows: Span[], from: number): number {
  const [start, end] = rows[from]!
  const next = rows[from + 1] ?? rows[from - 1]
  return end - start + (next ? Math.max(0, next[0] - end, start - next[1]) : 0)
}

// How far a row moves along the flow while the lifted row sits at `to`: back by the room if the lifted row has
// passed it going on, on by it if passed going back.
export const shift = (i: number, from: number, to: number, size: number): number =>
  i > from && i <= to ? -size : i < from && i >= to ? size : 0

// The lifted row's offset along the flow when it sits at `to`: level with the far end of the row it passed going
// on, or with the start of the row it passed going back.
export const slot = (rows: Span[], from: number, to: number): number =>
  to > from ? rows[to]![1] - rows[from]![1] : to < from ? rows[to]![0] - rows[from]![0] : 0

export interface ReorderParams {
  axis: 'x' | 'y'
  /** A selector for the part of each row that lifts it; without one the whole row does. */
  handle: string
  /** The rows making room and travelling. */
  spring: SpringInput
  /** The row let go. */
  drop: SpringInput
}

export const reorder: AttachedDef<ReorderParams> = {
  name: 'reorder',
  kind: 'attached',
  layer: 'intent',
  defaults: { axis: 'y', handle: '', spring: 'travel', drop: 'snap' },
  args: ['axis'],
  reduced: 'instant',

  attach(el, p, api) {
    const x = p.axis == 'x'
    const scroll = x ? 'scrollLeft' : 'scrollTop'
    // Handles given touch-action, to take it off again.
    const grips = new Set<HTMLElement>()
    // The lifted row and the row a press is on.
    let row: Element | undefined
    let pressed: Element | undefined
    // At the lift: the laid-out rows and their extents, the lifted row's index among them and the place it has
    // reached, the room each makes, its own index among the children, and each row's offset sent.
    let rows: Element[] = []
    let lanes: Span[] = []
    let from = 0
    let to = 0
    let size = 0
    let origin = 0
    let shifts: number[] = []
    // 1 along the flow, -1 along x on a right to left page.
    let dir = 1
    // The lifted row's offset along the flow when lifted, and the offsets it moves one to one between.
    let base = 0
    let bounds: Span = [0, 0]
    // Lifted by keys rather than a pointer, and the node being moved.
    let keys = false
    let moving = false
    // The pointer: its travel along the axis since the press, and where it is.
    let delta = 0
    let pointer = 0
    // The scroll container: its visible extent along the axis, its scroll at the lift and now, and scrolling not yet applied.
    let scroller: Element = el
    let edges: Span = [0, 0]
    let start = 0
    let scrolled = 0
    let pending = 0
    let frame: (() => void) | undefined
    let wait: (() => void) | undefined

    // The list's child that holds a node, if any.
    function rowOf(node: Element | null): Element | null {
      while (node && node.parentElement != el) node = node.parentElement
      return node
    }
    const index = (child: Element) => [...el.children].indexOf(child)
    // A flow offset as the point the writer takes.
    const point = (flow: number): Point => (x ? [flow * dir, 0] : [0, flow * dir])

    // The nearest container that scrolls along the axis, the list itself included, else the page.
    function scrollerOf(): Element {
      const page = document.scrollingElement ?? document.documentElement
      for (let node: Element | null = el; node && node != page && node != document.body; node = node.parentElement) {
        const overflow = getComputedStyle(node)[x ? 'overflowX' : 'overflowY']
        if (/auto|scroll|overlay/.test(overflow) && (x ? node.scrollWidth > node.clientWidth : node.scrollHeight > node.clientHeight)) return node
      }
      return page
    }

    // Lifts a row: one measure of the list, its rows and its scroll container, then everything is worked out from
    // that until the drop.
    function lift(target: Element, byKeys: boolean): void {
      const children = [...el.children]
      scroller = scrollerOf()
      const [list, ...boxes] = measure([el, ...children, scroller])
      const view = boxes.pop()!
      const laid = children.filter((_, i) => boxes[i]!.width || boxes[i]!.height)
      from = to = laid.indexOf(target)
      if (from < 0) return
      const style = getComputedStyle(el)
      const rtl = x && style.direction == 'rtl'
      dir = rtl ? -1 : 1
      rows = laid
      lanes = spans(
        boxes.filter((box) => box.width || box.height),
        p.axis,
        rtl,
      )
      size = room(lanes, from)
      shifts = rows.map(() => 0)
      origin = index(target)
      // The list's content, all of it when it scrolls itself, along the flow.
      const near = x
        ? list!.left + el.clientLeft - el.scrollLeft - (rtl ? el.scrollWidth - el.clientWidth : 0) + parseFloat(style.paddingLeft)
        : list!.top + el.clientTop - el.scrollTop + parseFloat(style.paddingTop)
      const far = near + (x ? el.scrollWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) : el.scrollHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom))
      const [low, high] = spans([x ? { left: near, right: far, top: 0, bottom: 0 } : { left: 0, right: 0, top: near, bottom: far }], p.axis, rtl)[0]!
      bounds = [low - lanes[from]![0], high - lanes[from]![1]]
      base = keeper.offset(target)[x ? 0 : 1] * dir
      const page = scroller == (document.scrollingElement ?? document.documentElement)
      edges = page ? [0, x ? innerWidth : innerHeight] : x ? [view.left + scroller.clientLeft, view.left + scroller.clientLeft + scroller.clientWidth] : [view.top + scroller.clientTop, view.top + scroller.clientTop + scroller.clientHeight]
      start = scrolled = scroller[scroll]
      pending = delta = 0
      row = keeper.left = target
      keys = byKeys
      api.setState(target, 'lifted')
      api.emit(target, 'reorderstart', { from: origin, to: origin })
      if (!byKeys) frame = api.clock.add(tick, 'read')
    }

    // The lifted row has reached a new place: the rows between make room, and the page hears where it is.
    function reach(next: number): void {
      if (next == to) return
      const was = index(rows[to]!)
      to = next
      rows.forEach((other, i) => {
        const offset = shift(i, from, to, size)
        if (i != from && offset != shifts[i]) keeper.send(other, point((shifts[i] = offset)))
      })
      api.emit(row!, 'reordermove', { from: was, to: index(rows[to]!) })
    }

    // Draws the pointer's row where the pointer and the scroll put it, one to one inside the list and resisting
    // beyond, and finds the place its centre has reached.
    function draw(): void {
      const raw = base + (delta + scrolled - start) * dir
      const [low, high] = bounds
      const length = high - low + lanes[from]![1] - lanes[from]![0]
      const at = raw < low ? low + resist(raw - low, length) : raw > high ? high + resist(raw - high, length) : raw
      const shown = point(at)
      keeper.send(row!, shown, shown)
      reach(place(lanes, from, (lanes[from]![0] + lanes[from]![1]) / 2 + at))
    }

    // Each frame while a pointer holds a row: near an edge of the scroll container the container scrolls, faster
    // the nearer the edge, and the row stays under the pointer whoever scrolled.
    function tick(dt: number): void {
      const [near, far] = edges
      const depth = Math.max(-1, Math.min(1, pointer < near + REORDER_SCROLL_EDGE ? (pointer - near) / REORDER_SCROLL_EDGE - 1 : pointer > far - REORDER_SCROLL_EDGE ? 1 - (far - pointer) / REORDER_SCROLL_EDGE : 0))
      pending += (depth * REORDER_SCROLL_SPEED * dt) / 1000
      const whole = Math.trunc(pending)
      if (whole) {
        pending -= whole
        scroller.scrollBy(x ? { left: whole, behavior: 'instant' } : { top: whole, behavior: 'instant' })
      }
      if (scroller[scroll] != scrolled) {
        scrolled = scroller[scroll]
        draw()
      }
    }

    // Ends the lift: every row heads home, the lifted one on the drop spring from its speed, and the page hears
    // where it ended.
    function finish(speed?: Point, end = origin): void {
      const lifted = row!
      frame?.()
      wait?.()
      frame = wait = row = keeper.left = undefined
      rows.forEach((other) => other != lifted && keeper.send(other, ZERO))
      keeper.send(lifted, ZERO, undefined, speed, p.drop)
      api.emit(lifted, 'reorderend', { from: origin, to: end })
      api.setState(lifted, 'lifted', false)
    }

    // Drops the lifted row at its place. A new place is offered to the host first: unless it cancels, the node
    // moves and every row lands from where it is drawn; if it cancels, everything stays drawn in the new order
    // until the host moves the nodes, or one frame passes and it all springs back.
    function drop(speed?: Point): void {
      const lifted = row!
      if (to == from) return finish(speed)
      const target = rows[to]!
      const end = index(target)
      if (api.emit(lifted, 'reorder', { from: origin, to: end })) {
        // Moving a node loses its focus in every engine, so the focus inside the row is given back.
        const focused = lifted.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
        moving = true
        to > from ? target.after(lifted) : target.before(lifted)
        keeper.change()
        focused?.focus?.()
        moving = false
        return finish(speed, end)
      }
      frame?.()
      frame = undefined
      keeper.send(lifted, point(slot(lanes, from, to)), undefined, speed, p.drop)
      wait = api.clock.add(() => row && finish())
    }

    // The observers saw the rows change: while lifted the cached midpoints no longer describe the list, so the
    // row is put back; after a cancelled drop it is the host moving the nodes. New rows' handles are readied.
    function changed(): void {
      if (row) finish()
      ready()
    }

    // Each handle exists only to be dragged, so the browser never pans from it.
    function ready(): void {
      if (p.handle) {
        el.querySelectorAll<HTMLElement>(p.handle).forEach((grip) => {
          if (!grips.has(grip) && grip.style) {
            grips.add(grip)
            grip.style.setProperty('touch-action', 'none')
          }
        })
      }
    }

    // First, so a handle that is not a valid selector stops the juice before anything listens.
    ready()
    const keeper = keep(el, { stagger: 0, spring: p.spring }, api, changed)

    // A primary press on a row, or on its handle, that may respond. A field or editable text inside a row is left
    // to itself. A touch on a row with no handle must be held still before it lifts.
    function press(event: PointerEvent): number | false {
      const target = event.target as Element
      const found = rowOf(target)
      if (!found || row || disabled(el) || disabled(found)) return false
      const grip = p.handle ? target.closest(p.handle) : null
      if (p.handle ? !grip || !found.contains(grip) : target.closest(FIELDS) || (target as HTMLElement).isContentEditable) return false
      pressed = found
      pointer = x ? event.clientX : event.clientY
      return event.pointerType == 'touch' && !p.handle ? REORDER_TOUCH_DELAY : 0
    }

    const unhand = gesture(
      el,
      api,
      {
        axis: p.axis,
        still: true,
        press,
        lift: () => row || lift(pressed!, false),
        follow(dx, dy, event) {
          delta = x ? dx : dy
          pointer = x ? event.clientX : event.clientY
          if (row && !keys) draw()
        },
        // Let go, it drops; cancelled, lost or the window left, it is put back.
        release(speed, moved, event) {
          if (moved && row && !keys) event.type == 'pointerup' ? drop(x ? [speed.x, 0] : [0, speed.y]) : finish()
        },
      },
    )

    // Space or Enter on a focused row lifts it and drops it; arrows along the axis move it a place, flipped along
    // x on a right to left page; Escape puts it back.
    function key(event: KeyboardEvent): void {
      const target = event.target as Element
      const [axis, step] = STEPS[event.key] ?? []
      if (target.parentElement != el || (row && (!keys || row != target)) || disabled(el) || disabled(target)) return
      if (event.key == ' ' || event.key == 'Enter') {
        if (!event.repeat) row ? drop() : lift(target, true)
      } else if (row && event.key == 'Escape') finish()
      else if (row && axis == p.axis) {
        reach(Math.max(0, Math.min(rows.length - 1, to + step! * dir)))
        keeper.send(row, point(slot(lanes, from, to)))
      } else return
      event.preventDefault()
    }

    // Focus leaving a row lifted by keys puts it back, unless it is the row's own node being moved.
    const blur = (event: FocusEvent) => keys && row == event.target && !moving && finish()

    if (process.env.NODE_ENV !== 'production') {
      if (companion(el, 'travel') != null) warn('A list with juice-reorder travels by itself: juice-travel on it moves its rows twice.', el)
      if ([...el.children].some((child) => !child.matches(FOCUSABLE))) {
        warn('Rows of a juice-reorder list that cannot take focus cannot be reordered by keys. Add tabindex="0" to each row.', el)
      }
    }
    el.addEventListener('keydown', key as EventListener)
    el.addEventListener('focusout', blur as EventListener)

    return () => {
      unhand()
      el.removeEventListener('keydown', key as EventListener)
      el.removeEventListener('focusout', blur as EventListener)
      frame?.()
      wait?.()
      keeper.stop()
      grips.forEach((grip) => {
        grip.style.removeProperty('touch-action')
        if (!grip.getAttribute('style')) grip.removeAttribute('style')
      })
    }
  },
}
