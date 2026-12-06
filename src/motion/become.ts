// become: an element that appears takes over from one of the same name that has just gone. It starts drawn at the
// old one's box and springs to its own, so a card grows into the page it opens. A named element inside a moving
// one is corrected each frame to keep its own proportions; one with no match of its own keeps its own size.
import { clock } from '../core/clock.js'
import { reduced } from '../core/reduced.js'
import type { AttachApi, AttachedDef, Mover, Spring } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { boxSpeed, carried, drawn, morph, morphSpeed, nested, type Box, type Morph, type Origin } from './morph.js'
import { measure } from './rect.js'
import { spring, SPRING_PRECISION, SPRING_PRECISION_SCALE } from './spring.js'
import { flush } from './writer.js'

interface Named {
  el: Element
  name: string
  input: SpringInput
  api: AttachApi
  mover: Mover
  /** Whether the observer last reported a size. */
  shown?: boolean
  /** Its resting box at the last measure, against the document; none if it had no size or has gone. */
  box?: Box
  /** While it moves: its resting box on screen and its transform origin. */
  rest?: Box
  origin?: Origin
  /** The springs of the box it wants to be drawn at, as channels from its resting box; none when carried. */
  springs?: Spring[]
  /** This frame's wanted box on screen. */
  wanted?: Box
  /** The channel --juice-progress follows, and where it started. */
  track?: [channel: number, from: number]
}

const IDENTITY: Morph = [0, 0, 1, 1]
const STILL: Box = { left: 0, top: 0, width: 0, height: 0 }
// The events that start a gesture, and so a measure pass that forgets every gone element.
const PASSES = ['pointerdown', 'keydown']

// Every named element, the gone ones by name with where they were drawn and how fast they moved, and every element
// moving or carried, in document order.
const named = new Map<Element, Named>()
const gone = new Map<string, [box: Box, speed: Box]>()
let motion: Named[] = []
let frame: (() => void) | undefined
let observer: ResizeObserver | undefined

// A screen box moved to the document's coordinates (1) or back to the screen's (-1), so a scroll does not stale it.
const paged = (box: Box, sign: number): Box => ({ left: box.left + sign * scrollX, top: box.top + sign * scrollY, width: box.width, height: box.height })

// Channels as the writer takes them.
const channels = ([x, y, scaleX, scaleY]: Morph) => ({ x, y, scaleX, scaleY })

// An element's transform origin, in px from its top left.
function originOf(el: Element): Origin {
  const [x = 0, y = 0] = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat)
  return [x, y]
}

// Puts a list of named elements in document order, ancestors before what they hold.
const order = (list: Named[]) => list.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))

// The nearest named element around this one, if it is moving.
function carrier(n: Named): Named | undefined {
  for (let el = n.el.parentElement; el; el = el.parentElement) {
    const found = named.get(el)
    if (found) return motion.includes(found) ? found : undefined
  }
}

// Fresh resting boxes for every named element, in one layout. Run by a press, a key press or a resize, it also
// forgets every gone element, so a name is only handed on by a swap since the last gesture.
function pass(event?: Event): void {
  if (event) gone.clear()
  const list = [...named.values()]
  measure(list.map((n) => n.el)).forEach((box, i) => (list[i]!.box = box.width || box.height ? paged(box, 1) : undefined))
}

// Starts or stops the measure passes for gestures and resizes.
function listen(on: boolean): void {
  for (const type of PASSES) (on ? document.addEventListener : document.removeEventListener).call(document, type, pass, true)
  ;(on ? addEventListener : removeEventListener)('resize', pass)
}

// Ends an element's move: its channels back to rest and its progress gone, and the page told if it moved on its own.
function settle(n: Named, quiet?: boolean): void {
  motion = motion.filter((other) => other != n)
  n.springs?.forEach((s) => s.stop())
  n.mover.set(channels(IDENTITY))
  ;(n.el as HTMLElement).style?.removeProperty('--juice-progress')
  if (n.springs && !quiet) n.api.emit(n.el, 'become')
  n.springs = n.wanted = n.rest = n.origin = n.track = undefined
}

// An element has gone: hidden, taken off the page, or no longer named. Where it was drawn, moved by any become
// movement it was making, and that movement's speed are kept for the next element to take its name.
function leave(n: Named): void {
  const moving = motion.includes(n)
  const box = moving ? paged(n.wanted!, 1) : n.box
  if (box) gone.set(n.name, [box, n.springs ? boxSpeed(n.rest!, n.origin!, n.springs.map((s) => s.velocity) as Morph) : STILL])
  if (moving) settle(n, true)
  n.shown = false
  n.box = undefined
}

// Each frame, after every spring has stepped: each element's wanted box, and its channels corrected for the nearest
// moving named element around it, written at once. An element lands once its springs and its carrier have.
function apply(): void {
  let landed = false
  for (const n of [...motion]) {
    const parent = carrier(n)
    const own = n.springs?.map((s) => s.value) as Morph | undefined
    if (!parent && (!n.springs || n.springs.every((s) => s.value == s.target && !s.velocity))) {
      settle(n)
      landed = true
      continue
    }
    n.wanted = own ? drawn(n.rest!, n.origin!, own) : carried(n.rest!, n.origin!, parent!.rest!, parent!.wanted!)
    n.mover.set(channels(parent ? nested(n.rest!, n.wanted, n.origin!, parent.rest!, parent.wanted!) : own!))
    flush(n.el)
    if (n.track) {
      const [i, from] = n.track
      const to = IDENTITY[i]!
      n.api.setVar(n.el, 'progress', Math.round((1 - (own![i]! - to) / (from - to)) * 1000) / 1000)
    }
  }
  if (landed) pass()
  if (!motion.length) {
    frame?.()
    frame = undefined
  }
}

// Elements have appeared. Each with a gone element of its name starts drawn at that one's box and springs to its
// own, from the gone one's speed; named elements inside a moving one are carried with it. Everything is measured
// in one layout, and the first frame is written before anything can paint.
function arrive(list: Named[]): void {
  list.forEach((n) => (n.shown = true))
  const matched = order(list.filter((n) => gone.has(n.name)))
  if (!matched.length && !motion.length) return
  const all = order([...named.values()].filter((n) => n.shown))
  const rests = new Map(measure(all.map((n) => n.el)).map((box, i) => [all[i]!, box]))
  rests.forEach((box, n) => (n.box = paged(box, 1)))
  for (const n of matched) {
    const [old, speed] = gone.get(n.name)!
    gone.delete(n.name)
    if (reduced()) {
      n.api.emit(n.el, 'become')
      continue
    }
    const rest = rests.get(n)!
    const origin = originOf(n.el)
    const start = morph(rest, paged(old, -1), origin)
    const speeds = morphSpeed(rest, origin, speed)
    // --juice-progress follows the channel with furthest to go, in px.
    const distances = start.map((value, i) => Math.abs(value - IDENTITY[i]!) * (i < 2 ? 1 : i == 2 ? rest.width : rest.height))
    const furthest = distances.indexOf(Math.max(...distances))
    n.rest = rest
    n.origin = origin
    n.springs = start.map((value, i) => spring(n.input, value, i < 2 ? SPRING_PRECISION : SPRING_PRECISION_SCALE).to(IDENTITY[i]!, { velocity: speeds[i] }))
    n.track = distances[furthest] ? [furthest, start[furthest]!] : undefined
    motion.push(n)
  }
  for (const n of all) {
    if (!motion.includes(n) && carrier(n)) {
      n.rest = rests.get(n)
      n.origin = originOf(n.el)
      motion.push(n)
    }
  }
  order(motion)
  apply()
  if (motion.length) frame ??= clock.add(apply, 'write')
  else pass()
}

// The observer's reports: a size after none is an element appearing, no size is one going.
function sized(entries: ResizeObserverEntry[]): void {
  const appeared: Named[] = []
  for (const { target, borderBoxSize } of entries) {
    const n = named.get(target)
    if (!n) continue
    const size = borderBoxSize[0]!
    if (!(size.inlineSize || size.blockSize)) {
      if (n.shown) leave(n)
    } else if (!n.shown) appeared.push(n)
  }
  if (appeared.length) arrive(appeared)
}

export const become: AttachedDef<{ name: string; spring: SpringInput }> = {
  name: 'become',
  kind: 'attached',
  layer: 'motion',
  defaults: { name: '', spring: 'open' },
  args: ['name'],
  reduced: 'instant',

  attach(el, p, api) {
    if (!p.name) {
      if (process.env.NODE_ENV !== 'production') warn('juice-become needs a name, so it does nothing.', el)
      return () => {}
    }
    if (!named.size) listen(true)
    const n: Named = { el, name: String(p.name), input: p.spring, api, mover: api.move(el) }
    const [box] = measure([el])
    n.box = box!.width || box!.height ? paged(box!, 1) : undefined
    named.set(el, n)
    observer ??= new ResizeObserver(sized)
    observer.observe(el, { box: 'border-box' })
    return () => {
      if (n.shown) leave(n)
      named.delete(el)
      observer!.unobserve(el)
      if (!named.size) listen(false)
    }
  },
}
