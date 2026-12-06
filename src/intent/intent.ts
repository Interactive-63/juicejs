// intent: hover intent. A pointer resting on the element makes it active after `delay`, at once while its group is
// warm; heading for its `controls` keeps it active past its edge for up to `grace`, and the members of its group
// crossed on the way wait. One member of a group is active at a time. Keyboard focus makes it active at once.
// Mouse and pen only.
import type { AttachedDef } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { disabled, HOVERING } from './shared.js'

// How long after a group's member stops being active the next one is active at once, in ms (the specimen's).
export const INTENT_WARM = 700
// How far the near edge of controls is lengthened at each end, in px, and how many pointer moves back the
// triangle starts (the specimen's).
export const INTENT_TRIANGLE_PAD = 24
export const INTENT_TRIANGLE_FROM = 4

type XY = [x: number, y: number]
type Box = Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>

/** A member of a group, as the group sees it. */
interface Member {
  over: boolean
  /** The pointer is on it: it becomes active, or waits. */
  enter(): void
  /** It stops being active. */
  end(): void
}

/** A group's active member, whether that member is heading for its controls, the member waiting on that heading,
 * and the ms the group stays warm after its last active member. */
interface Group {
  active?: Member
  heading?: boolean
  waiting?: Member
  warm: number
  cool?: () => void
}

// Every named group on the page.
const groups = new Map<string, Group>()

// Which side of the line from a to b a point lies on, by sign; zero is on the line.
const side = (point: XY, a: XY, b: XY) => (point[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (point[1] - b[1])

// Whether the pointer, moving from `from` to `now`, is heading for a box: nearer the box's edge facing `from` than it
// was, and inside the triangle from `from` to that edge's ends, each lengthened by `pad`.
export function heading(from: XY, now: XY, box: Box, pad = INTENT_TRIANGLE_PAD): boolean {
  const gaps = [box.left - from[0], from[0] - box.right, box.top - from[1], from[1] - box.bottom]
  const near = gaps.indexOf(Math.max(...gaps))
  if (gaps[near]! <= 0) return false
  const edge = [box.left, box.right, box.top, box.bottom][near]!
  // The coordinate measured across the near edge: x for the left and right edges, y for the top and bottom.
  const across = near < 2 ? 0 : 1
  const a: XY = across ? [box.left - pad, edge] : [edge, box.top - pad]
  const b: XY = across ? [box.right + pad, edge] : [edge, box.bottom + pad]
  if (Math.abs(now[across] - edge) >= Math.abs(from[across] - edge)) return false
  const sides = [side(now, from, a), side(now, a, b), side(now, b, from)]
  return !(sides.some((s) => s < 0) && sides.some((s) => s > 0))
}

export interface IntentParams {
  /** ms the pointer rests before it is active, unless its group is warm. */
  delay: number
  /** A selector, matched in the document, for what it opens. */
  controls: string
  group: string
  /** ms it stays active heading for its controls; by default the grace role. */
  grace?: number
}

export const intent: AttachedDef<IntentParams> = {
  name: 'intent',
  kind: 'attached',
  layer: 'intent',
  defaults: { delay: 0, controls: '', group: '' },
  args: ['delay'],
  reduced: 'same',

  attach(el, p, api) {
    const controls = p.controls ? document.querySelector(p.controls) : null
    if (process.env.NODE_ENV !== 'production' && p.controls && !controls) {
      warn(`juice-intent's controls "${p.controls}" matches nothing, so it is not used.`, el)
    }
    let group = groups.get(p.group)
    if (!group) {
      group = { warm: 0 }
      if (p.group) groups.set(p.group, group)
    }
    const set = group
    // Where the pointer was over its last few moves, oldest first, and whether it is on the element, the pointer
    // or focus is on controls, or focus is on the element.
    const trail: XY[] = []
    let active = false
    let focused = false
    let pointed = false
    let inside = false
    // ms until it becomes active, and ms left heading for controls.
    let wait = 0
    let grace = 0
    let frame: (() => void) | undefined

    // Counts down the delay and the grace on the clock, and leaves it when neither runs.
    function tick(dt: number): void {
      if (wait > 0 && (wait -= dt) <= 0) on()
      if (grace > 0 && (grace -= dt) <= 0) end()
      if (wait <= 0 && grace <= 0) {
        frame?.()
        frame = undefined
      }
    }
    const run = () => (frame ??= api.clock.add(tick))

    // Becomes active, ending the group's other member.
    function on(): void {
      wait = 0
      if (active) return
      if (set.active && set.active != me) set.active.end()
      if (set.waiting == me) set.waiting = undefined
      active = true
      set.active = me
      api.setState(el, 'active')
      api.emit(el, 'active')
    }

    // A member crossed on the way to controls becomes active if the pointer is still on it.
    function handOver(): void {
      const next = set.waiting
      set.waiting = undefined
      next?.enter()
    }

    // The heading for controls is over, and it is still active.
    function arrived(): void {
      grace = 0
      if (set.active == me && set.heading) {
        set.heading = false
        handOver()
      }
    }

    // Stops being active. The group stays warm a while.
    function end(): void {
      wait = grace = 0
      if (!active) return
      active = false
      set.active = set.heading = undefined
      api.setState(el, 'active', false)
      api.emit(el, 'inactive')
      set.warm = INTENT_WARM
      set.cool ??= api.clock.add((dt) => {
        if ((set.warm -= dt) <= 0) {
          set.cool?.()
          set.cool = undefined
        }
      })
      handOver()
    }

    // The pointer is on it: active after the delay, at once while the group is warm. While another member is
    // heading for its controls, it waits.
    function enter(): void {
      if (!me.over || active || disabled(el)) return
      if (set.active && set.heading) set.waiting = me
      else if (!p.delay || set.active || set.warm > 0) on()
      else {
        wait = p.delay
        run()
      }
    }

    const me: Member = { over: false, enter, end }

    // Whether anything still keeps it active once the pointer has left: focus, or the pointer or focus on controls.
    const kept = () => focused || pointed || inside

    // The pointer left. Heading for controls, it stays active for up to the grace; otherwise it ends.
    function leave(event: PointerEvent): void {
      me.over = false
      wait = 0
      if (set.waiting == me) set.waiting = undefined
      if (!active || kept() || controls?.contains(event.relatedTarget as Node | null)) return
      const box = controls?.getBoundingClientRect()
      if (box && trail[0] && heading(trail[0], [event.clientX, event.clientY], box)) {
        grace = p.grace ?? api.feel('grace')
        set.heading = true
        run()
      } else end()
    }

    // Each pointer move: heading for controls, a turn off course ends it at once. Keeps the last few positions.
    function moved(): void {
      const { x, y, type } = api.pointer
      if (!HOVERING.includes(type) || !isFinite(x)) return
      const now: XY = [x, y]
      if (grace > 0 && controls && !pointed && !heading(trail[0] ?? now, now, controls.getBoundingClientRect())) end()
      const last = trail[trail.length - 1]
      if (last?.[0] != x || last[1] != y) trail.push(now)
      if (trail.length > INTENT_TRIANGLE_FROM) trail.shift()
    }

    // The pointer or focus leaving controls, and not for the element, ends it at once unless something else keeps it.
    const away = (event: Event) => !me.over && !kept() && !el.contains((event as FocusEvent).relatedTarget as Node | null) && end()

    const onEl: [string, (event: any) => void][] = [
      ['pointerenter', (event: PointerEvent) => HOVERING.includes(event.pointerType) && ((me.over = true), arrived(), enter())],
      ['pointerleave', (event: PointerEvent) => HOVERING.includes(event.pointerType) && leave(event)],
      // Keyboard focus is active at once; losing it ends it unless the pointer or controls keep it.
      [
        'focus',
        () => {
          if (el.matches(':focus-visible') && !disabled(el)) {
            focused = true
            on()
          }
        },
      ],
      [
        'blur',
        (event: FocusEvent) => {
          focused = false
          if (!controls?.contains(event.relatedTarget as Node | null)) away(event)
        },
      ],
      ['keydown', (event: KeyboardEvent) => event.key == 'Escape' && end()],
    ]
    const onControls: [string, (event: any) => void][] = [
      [
        'pointerenter',
        (event: PointerEvent) => {
          if (HOVERING.includes(event.pointerType)) {
            pointed = true
            arrived()
          }
        },
      ],
      [
        'pointerleave',
        (event: PointerEvent) => {
          pointed = false
          away(event)
        },
      ],
      ['focusin', () => (inside = true)],
      [
        'focusout',
        (event: FocusEvent) => {
          inside = !!controls?.contains(event.relatedTarget as Node | null)
          away(event)
        },
      ],
      ['keydown', (event: KeyboardEvent) => event.key == 'Escape' && end()],
    ]
    const unsubscribe = api.pointer.subscribe(moved)
    onEl.forEach(([type, fn]) => el.addEventListener(type, fn))
    onControls.forEach(([type, fn]) => controls?.addEventListener(type, fn))

    return () => {
      unsubscribe()
      frame?.()
      onEl.forEach(([type, fn]) => el.removeEventListener(type, fn))
      onControls.forEach(([type, fn]) => controls?.removeEventListener(type, fn))
      if (set.waiting == me) set.waiting = undefined
      if (set.active == me) {
        set.active = set.heading = undefined
        handOver()
      }
    }
  },
}
