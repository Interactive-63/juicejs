// travel: when a container's children are added, removed, reordered or resized, each child is drawn where it was
// and springs to its new place, in document order when staggered. A new child waits while the others make room,
// then pops in. Position only: a child that changes size snaps to it.
import { feel } from '../core/feel.js'
import { reduced } from '../core/reduced.js'
import type { AttachApi, AttachedDef, Mover } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { measure } from './rect.js'
import { contribute, flush } from './writer.js'

// How long a new child waits while the others make room, in ms.
export const TRAVEL_LEAD = 70
// The scale a new child pops in from, at full intensity.
export const TRAVEL_POP_FROM = 0.83

/** x and y in px. */
export type Point = [x: number, y: number]

/** A child's travel: its start corner in the container's content, its offset from it, and where it is heading. */
export interface Leg {
  corner: Point
  at: Point
  heading: Point
  /** ms before it heads home; set only on a leg that a fresh layout moved. */
  wait?: number
}

interface Kid {
  leg: Leg
  mover: Mover
  /** ms left before it heads home, and before a new child pops in. */
  wait: number
  lead: number
}

// A child's start corner, its top and inline-start edge, relative to the container's content, so a scroll of the
// page or of the container leaves it unchanged and a child that changes size does not travel for it.
export function corner(box: Pick<DOMRectReadOnly, 'left' | 'right' | 'top'>, base: Pick<DOMRectReadOnly, 'left' | 'right' | 'top'>, scroll: Point, rtl: boolean): Point {
  return [(rtl ? box.right - base.right : box.left - base.left) + scroll[0], box.top - base.top + scroll[1]]
}

// The legs for a fresh layout, given each laid-out child's kept leg (none for a new child) and fresh corner, in
// document order. A child whose corner moved is drawn where it was and carries on towards where it was heading,
// waiting its index times the stagger before it heads home; one that did not move keeps its leg; a new one has none.
export function relayout(children: [leg: Leg | undefined, fresh: Point][], stagger: number): (Leg | undefined)[] {
  return children.map(([leg, fresh], i) => {
    if (!leg) return
    const dx = leg.corner[0] - fresh[0]
    const dy = leg.corner[1] - fresh[1]
    return dx || dy ? { corner: fresh, at: [leg.at[0] + dx, leg.at[1] + dy], heading: [leg.heading[0] + dx, leg.heading[1] + dy], wait: i * stagger } : leg
  })
}

/** A container's kept children, for a juice that also moves them between layouts. */
export interface Keeper {
  /** The child left out of every move: its offset follows each new layout, so it stays where it is drawn. */
  left?: Element
  /** Sends a kept child towards an offset from its place, drawn first at `at` if given, from `speed` if given,
   * else at the speed it has. */
  send(child: Element, heading: Point, at?: Point, speed?: Point, spring?: SpringInput): void
  /** Where a kept child is drawn, as an offset from its place. */
  offset(child: Element): Point
  /** Takes the new layout now rather than when the observers next report. */
  change(): void
  stop(): void
}

// Keeps a container's children: on any change to them it measures once, draws each where it was and sends it to
// its new place. `changed` hears every change the observers report, after its moves have started.
export function keep(el: Element, p: { stagger: number; spring: SpringInput }, api: AttachApi, changed?: () => void): Keeper {
  const kids = new Map<Element, Kid>()
  const sizes = new WeakMap<Element, Point>()
  let moves = 0
  let frame: (() => void) | undefined

  // The container and every child measured in one layout: each laid-out child with its fresh corner, in
  // document order. A child with no box (hidden) is left out but still watched, so it pops in when shown.
  const read = (): [Element, Point][] => {
    const children = [...el.children]
    const [base, ...boxes] = measure([el, ...children])
    const rtl = getComputedStyle(el).direction == 'rtl'
    const scroll: Point = [el.scrollLeft, el.scrollTop]
    return children.flatMap((child, i) => {
      const box = boxes[i]!
      if (box.width || box.height) return [[child, corner(box, base!, scroll, rtl)] as [Element, Point]]
      // One already watched is left alone, so a hiding the observer has yet to report is not lost.
      if (!sizes.has(child)) {
        sizes.set(child, [0, 0])
        observer.observe(child, { box: 'border-box' })
      }
      return []
    })
  }

  // Starts keeping a child from its corner, at rest.
  const hold = (child: Element, at: Point): Kid => {
    const kid: Kid = { leg: { corner: at, at: [0, 0], heading: [0, 0] }, mover: contribute(child), wait: 0, lead: 0 }
    kids.set(child, kid)
    observer.observe(child, { box: 'border-box' })
    return kid
  }

  // Stops keeping a child that has left or been hidden: its movement and its state go with it.
  const forget = (child: Element, kid: Kid) => {
    kid.mover.stop()
    if (kid.lead > 0) api.setState(child, 'entering', false)
    if (child.parentElement != el) {
      observer.unobserve(child)
      sizes.delete(child)
    }
    kids.delete(child)
  }

  // Sends a child home from wherever it is, at the speed it has.
  const home = (kid: Kid) => {
    kid.leg.heading = [0, 0]
    kid.mover.to({ x: 0, y: 0 }, { spring: p.spring })
  }

  // Once every child is at rest and nothing waits, tells the page and refreshes the corners. A newer move
  // cancels the older one's event.
  const land = () => {
    const token = moves
    void Promise.all([...kids.values()].map((kid) => kid.mover.settled)).then(() => {
      if (token == moves && !frame) {
        api.emit(el, 'travel')
        refresh()
      }
    })
  }

  // Counts down the waits in clock time, starting each move as its turn comes, and leaves the clock once
  // nothing waits.
  const tick = (dt: number) => {
    let waiting = false
    kids.forEach((kid, child) => {
      if (kid.lead > 0 && (kid.lead -= dt) <= 0) {
        api.setState(child, 'entering', false)
        kid.mover.to({ scale: 1 }, { spring: p.spring })
      }
      if (kid.wait > 0 && (kid.wait -= dt) <= 0) home(kid)
      waiting ||= kid.lead > 0 || kid.wait > 0
    })
    if (!waiting) {
      frame?.()
      frame = undefined
      land()
    }
  }

  // New corners without moving anything: after a landing, or when the container's width gives a new layout.
  const refresh = () =>
    read().forEach(([child, fresh]) => {
      const kid = kids.get(child)
      if (kid) kid.leg.corner = fresh
    })

  // The children changed: one measure, then each child is drawn where it was and sent on its way. The child left
  // out is only drawn where it was.
  const change = () => {
    watcher.takeRecords()
    moves++
    const laid = read()
    const present = new Set(laid.map(([child]) => child))
    kids.forEach((kid, child) => present.has(child) || forget(child, kid))
    if (reduced()) {
      laid.forEach(([child, fresh]) => {
        const kid = kids.get(child)
        if (kid) kid.leg.corner = fresh
        else hold(child, fresh)
      })
      api.emit(el, 'travel')
      return
    }
    const legs = relayout(
      laid.map(([child, fresh]) => {
        const kid = kids.get(child)
        return [kid && { corner: kid.leg.corner, at: [kid.mover.value.x, kid.mover.value.y], heading: kid.leg.heading }, fresh]
      }),
      p.stagger,
    )
    laid.forEach(([child, fresh], i) => {
      const leg = legs[i]
      let kid = kids.get(child)
      if (!kid) {
        kid = hold(child, fresh)
        kid.lead = TRAVEL_LEAD
        kid.mover.set({ scale: 1 - (1 - TRAVEL_POP_FROM) * feel().intensity })
        api.setState(child, 'entering')
        flush(child)
      } else if (leg?.wait != null) {
        const { x, y } = kid.mover.velocity
        kid.leg = leg
        kid.mover.set({ x: leg.at[0], y: leg.at[1] })
        if (child == keeper.left) leg.heading = leg.at
        else {
          kid.wait = leg.wait
          if (!kid.wait) leg.heading = [0, 0]
          kid.mover.to({ x: leg.heading[0], y: leg.heading[1] }, { velocity: { x, y }, spring: p.spring })
        }
        flush(child)
      }
    })
    if ([...kids.values()].some((kid) => kid.lead > 0 || kid.wait > 0)) frame ??= api.clock.add(tick)
    else land()
  }

  // A child that changed size moves its neighbours; the container's own width changing is a new layout. The first
  // size reported for anything is where it starts, not a change.
  const observer = new ResizeObserver((entries) => {
    let relaid = false
    let resized = false
    for (const { target, borderBoxSize } of entries) {
      const size: Point = [borderBoxSize[0]!.inlineSize, borderBoxSize[0]!.blockSize]
      const was = sizes.get(target)
      sizes.set(target, size)
      if (!was) continue
      if (target == el) relaid ||= size[0] != was[0]
      else resized ||= size[0] != was[0] || size[1] != was[1]
    }
    if (relaid) refresh()
    else if (resized) observed()
  })
  // A change the observers report, told to whoever keeps the children with travel.
  const observed = () => {
    change()
    changed?.()
  }
  const watcher = new MutationObserver(observed)

  const keeper: Keeper = {
    send(child, heading, at, speed, spring) {
      const kid = kids.get(child)
      if (!kid) return
      kid.leg.heading = heading
      if (at) kid.mover.set({ x: at[0], y: at[1] })
      if (at != heading) kid.mover.to({ x: heading[0], y: heading[1] }, { velocity: speed && { x: speed[0], y: speed[1] }, spring: spring ?? p.spring })
    },
    offset(child) {
      const value = kids.get(child)?.mover.value
      return value ? [value.x, value.y] : [0, 0]
    },
    change,
    stop() {
      moves++
      frame?.()
      watcher.disconnect()
      observer.disconnect()
      kids.forEach((kid, child) => forget(child, kid))
    },
  }

  observer.observe(el, { box: 'border-box' })
  read().forEach(([child, fresh]) => hold(child, fresh))
  watcher.observe(el, { childList: true })
  return keeper
}

export const travel: AttachedDef<{ stagger: number; spring: SpringInput }> = {
  name: 'travel',
  kind: 'attached',
  layer: 'motion',
  defaults: { stagger: 0, spring: 'travel' },
  args: ['stagger'],
  reduced: 'instant',

  // The children travel on every change to them.
  attach: (el, p, api) => keep(el, p, api).stop,
}
