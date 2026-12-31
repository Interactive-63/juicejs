// The element writer: one per element, summing every contribution to its movement and writing the result
// as inline translate, rotate and scale in the clock's write phase. Nothing else on the element is touched.
import { clock } from '../core/clock.js'
import type { Channels, Mover, Spring } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { spring, SPRING_PRECISION, SPRING_PRECISION_SCALE } from './spring.js'

interface Part {
  /** One spring per channel, in CHANNELS order, made when the channel is first used. */
  springs: Spring[]
  input?: SpringInput
  mover: Mover
}

interface Writer extends Set<Part> {
  author?: Part
  leave?: () => void
  /** The author's own inline translate, rotate and scale, empty where there is none. */
  own?: string[]
}

// The first ADDED channels add across contributions and the rest multiply. PROPERTY says which property
// each feeds; a property goes back to the author's own when its written value is the one in AT_IDENTITY.
const CHANNELS: (keyof Channels)[] = ['x', 'y', 'rotate', 'rotateX', 'rotateY', 'scale', 'scaleX', 'scaleY']
const ADDED = 5
const IDENTITY = [0, 0, 0, 0, 0, 1, 1, 1]
const PROPERTY = [0, 0, 1, 1, 1, 2, 2, 2]
export const PROPERTIES = ['translate', 'rotate', 'scale']
const AT_IDENTITY = ['0px 0px', '0deg', '1 1']

const writers = new WeakMap<Element, Writer>()
// Whoever asked to hear each element's offsets after every write.
const watchers = new WeakMap<Element, Set<(x: number, y: number) => void>>()

// The style an element can be written through, if it has one.
const styleOf = (el: Element): CSSStyleDeclaration | undefined => (el as HTMLElement).style

// The element's writer, made on first use.
function writerOf(el: Element): Writer {
  let writer = writers.get(el)
  if (!writer) {
    writers.set(el, (writer = new Set()))
    const style = styleOf(el)
    writer.own = style && PROPERTIES.map((property) => style.getPropertyValue(property))
    if (process.env.NODE_ENV !== 'production') {
      const name = el.tagName ? `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}>` : String(el)
      if (!style) warn(`${name} has no style to write to, so move() ignores it.`, el)
      else if (PROPERTIES.some((property) => !/^(none)?$/.test(getComputedStyle(el).getPropertyValue(property)))) {
        warn(`${name} has its own translate, rotate or scale, which move() overrides while it moves.`, el)
      }
    }
  }
  return writer
}

// Puts the writer on the clock's write phase, if it is not already there.
function join(el: Element, writer: Writer): void {
  writer.leave ??= clock.add(() => write(el, writer), 'write')
}

// Takes the writer off the clock.
function leave(writer: Writer): void {
  writer.leave?.()
  writer.leave = undefined
}

// One frame's write. A property whose channels are at identity and at rest is given back to the author rather
// than written, and once nothing moves the writer leaves the clock. An element that has left the document, or has
// no style, lands at once where it was heading, so each mover's settled resolves and it is at rest if put back.
function write(el: Element, writer: Writer): void {
  const style = styleOf(el)
  if (!el.isConnected || !style) writer.forEach((part) => part.springs.forEach((s) => s.set(s.target)))
  const sum = IDENTITY.slice()
  const busy = [0, 0, 0]
  let moving = 0
  writer.forEach((part) =>
    part.springs.forEach((s, i) => {
      if (i < ADDED) sum[i]! += s.value
      else sum[i]! *= s.value
      if (s.value != s.target || s.velocity) busy[PROPERTY[i]!] = moving = 1
    }),
  )
  const [x, y, rotate, rotateX, rotateY, scale, scaleX, scaleY] = sum as [number, number, number, number, number, number, number, number]
  // The three rotations add as one rotation vector: exact for one axis, very close for small mixed angles.
  const turn = rotateX || rotateY ? `${rotateX} ${rotateY} ${rotate} ${Math.hypot(rotateX, rotateY, rotate)}deg` : `${rotate}deg`
  ;[`${x}px ${y}px`, turn, `${scale * scaleX} ${scale * scaleY}`].forEach((value, i) =>
    style?.setProperty(PROPERTIES[i]!, busy[i] || value != AT_IDENTITY[i] ? value : writer.own![i]!),
  )
  watchers.get(el)?.forEach((fn) => fn(x, y))
  if (!moving) leave(writer)
}

// A new contribution to the element's movement.
function contribution(el: Element, input?: SpringInput): Part {
  const springs: Spring[] = []

  // Applies fn to the spring of each channel named in values, then has the writer write the result.
  const each = (values: Partial<Channels>, fn: (s: Spring, value: number, i: number) => void): Mover => {
    const writer = writerOf(el)
    writer.add(part)
    CHANNELS.forEach((channel, i) => {
      const value = values[channel]
      if (value != null) {
        fn((springs[i] ??= spring(undefined, IDENTITY[i], i < ADDED ? SPRING_PRECISION : SPRING_PRECISION_SCALE)), value, i)
      }
    })
    join(el, writer)
    return mover
  }

  // Every channel's value or velocity, with identity and 0 for channels never used.
  const read = (key: 'value' | 'velocity') =>
    Object.fromEntries(
      CHANNELS.map((channel, i) => [channel, springs[i]?.[key] ?? (key == 'value' ? IDENTITY[i] : 0)]),
    ) as unknown as Channels

  const mover: Mover = {
    to: (values, opts) =>
      each(values, (s, value, i) =>
        s.to(value, { velocity: opts?.velocity?.[CHANNELS[i]!], spring: opts?.spring ?? part.input }),
      ),
    set: (values) => each(values, (s, value) => s.set(value)),
    get value() {
      return read('value')
    },
    get velocity() {
      return read('velocity')
    },
    get settled() {
      return Promise.all(springs.map((s) => s.settled)).then(() => {})
    },

    // Removes this contribution. The last one to go puts the author's own properties back, and takes the
    // style attribute too if that leaves it empty, so the element is as the author made it.
    stop() {
      const writer = writers.get(el)
      if (writer?.delete(part)) {
        springs.forEach((s) => s.stop())
        if (writer.author == part) writer.author = undefined
        if (writer.size) join(el, writer)
        else {
          leave(writer)
          writers.delete(el)
          watchers.get(el)?.forEach((fn) => fn(0, 0))
          const style = styleOf(el)
          if (style) {
            PROPERTIES.forEach((property, i) => style.setProperty(property, writer.own![i]!))
            // Reading the attribute first brings it up to date with the inline style. Engines that
            // update it lazily otherwise recreate an empty one after it is removed.
            if (!el.getAttribute('style')) el.removeAttribute('style')
          }
        }
      }
    },
  }

  const part: Part = { springs, input, mover }
  writerOf(el).add(part)
  return part
}

// Writes an element's current values at once, so a move started after the frame's write phase (in an observer,
// or a host's own frame callback) never paints a frame in the wrong place.
export function flush(el: Element): void {
  const writer = writers.get(el)
  if (writer) write(el, writer)
}

// Calls fn with the element's summed x and y after each write of it, and with zeros once nothing moves it,
// until the returned remover is called.
export function watch(el: Element, fn: (x: number, y: number) => void): () => void {
  const fns = watchers.get(el) ?? new Set()
  watchers.set(el, fns.add(fn))
  return () => void fns.delete(fn)
}

// The author's own inline values under what the writer writes to an element, for a measurement to swap in; none
// for an element it does not write to.
export const written = (el: Element): string[] | undefined => writers.get(el)?.own

// Adds a fresh contribution to an element's movement, alongside any others. Attached juices each take one.
export function contribute(el: Element, input?: SpringInput): Mover {
  return contribution(el, input).mover
}

// The author's own mover for an element: the same one on every call, so a second move(el).to() retargets
// the first. An input replaces its default spring.
export function move(el: Element, input?: SpringInput): Mover {
  const part = (writerOf(el).author ??= contribution(el, input))
  if (input != null) part.input = input
  return part.mover
}
