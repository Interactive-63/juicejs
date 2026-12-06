// drag: follows the hand along its axis, resists past its bounds, and on release springs to the snap point its
// projected landing chooses, at the speed it was let go. Arrows, Home and End move it between points, and
// juice-at moves it from markup or script.
import { config } from '../core/config.js'
import { feel } from '../core/feel.js'
import { reduced } from '../core/reduced.js'
import type { AttachedDef, Channels } from '../core/registry.js'
import type { SpringInput, SpringSpec } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { companion, disabled, short } from './shared.js'
import { choose, decide, label, nearest, points, towards, travel, type Point } from './snap.js'
import { project, resist, velocity } from './velocity.js'

// The furthest a thrown thing leans, in degrees, and the springs it leans on while held and in flight (the
// throw specimen's).
export const DRAG_LEAN_MAX = 16
const LEAN_HELD: SpringSpec = { response: 424, bounce: 0 }
const LEAN_FLYING: SpringSpec = { response: 424, bounce: 0.1 }
// How far a key moves a drag that has no snap points, as a share of its travel.
export const DRAG_KEY_STEP = 0.1
// So a drag along its axis never scrolls the page, one across it always does, and pinching still zooms.
const TOUCH: Record<string, string> = { x: 'pan-y pinch-zoom', y: 'pan-x pinch-zoom', both: 'pinch-zoom' }
const CHANNEL = ['x', 'y'] as const
// Each key's axis (-1 for every axis in use) and move: a step towards the end (1) or the start (-1), or a
// jump to the last (2) or the first (-2) point.
const KEYS: Record<string, [axis: number, move: number]> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [1, -1],
  ArrowDown: [1, 1],
  Home: [-1, -2],
  End: [-1, 2],
}

export interface DragParams {
  axis: 'x' | 'y' | 'both'
  /** A selector for the ancestor whose content box bounds it; by default its offset parent. */
  bounds: string
  spring: SpringInput
  coast?: number
  give?: number
  /** Degrees per 1,000 px a second; by default the lean role on both axes and none on one. */
  lean?: number
  /** How far towards the next point a landing must reach before it leaves the one it was at. */
  finish: number
  snap?: string | (string | number)[]
  at?: string
}

export const drag: AttachedDef<DragParams> = {
  name: 'drag',
  kind: 'attached',
  layer: 'intent',
  defaults: { axis: 'both', bounds: '', spring: 'snap', finish: 0.5 },
  args: ['axis'],
  companions: ['snap', 'at'],
  reduced: 'instant',

  attach(el, p, api) {
    const style = (el as HTMLElement).style
    const axes = p.axis == 'x' ? [0] : p.axis == 'y' ? [1] : [0, 1]
    const both = axes.length > 1
    const mover = api.move(el)
    const tipper = api.move(el)
    const tracker = velocity()
    // Per axis: the travel's start and end offsets, the bounds' length, the snap points, and the point it is
    // at or heading for (-1 for none).
    const range: [number, number][] = [
      [0, 0],
      [0, 0],
    ]
    const lengths = [0, 0]
    const snaps: Point[][] = [[], []]
    const at = [-1, -1]
    let rtl = false
    let pointer: number | undefined
    let dragging = false
    let caught = false
    let flying = false
    let heading = 0
    let origin = [0, 0]
    let base = [0, 0]
    // Where it is heading, or resting: keys step on from here, so two quick presses step twice.
    let aim = [0, 0]
    let frame: (() => void) | undefined
    let unclick: (() => void) | undefined

    // Values for the axes in use, as channels.
    const pick = (values: number[]) => Object.fromEntries(axes.map((a) => [CHANNEL[a], values[a]])) as Partial<Channels>
    // Where it is now, per axis.
    const now = () => [mover.value.x, mover.value.y]
    // The travel's ends, lowest first.
    const ends = (a: number) => [Math.min(...range[a]!), Math.max(...range[a]!)] as const

    // Measures the bounds and the resting box once, for a gesture, a key or juice-at.
    function measure(): void {
      const rest = api.rect(el)
      const holder = (p.bounds ? el.parentElement?.closest(p.bounds) : (el as HTMLElement).offsetParent) ?? el.parentElement ?? el
      const box = holder.getBoundingClientRect()
      const computed = getComputedStyle(holder)
      const text = p.snap ?? companion(el, 'snap')
      rtl = getComputedStyle(el).direction == 'rtl'
      for (const a of axes) {
        const before = parseFloat(a ? computed.paddingTop : computed.paddingLeft) || 0
        const after = parseFloat(a ? computed.paddingBottom : computed.paddingRight) || 0
        const from = (a ? box.top + holder.clientTop : box.left + holder.clientLeft) + before
        lengths[a] = (a ? holder.clientHeight : holder.clientWidth) - before - after
        range[a] = travel(a ? rest.top : rest.left, a ? rest.height : rest.width, from, lengths[a]!, !a && rtl)
        snaps[a] = text == null ? [] : points(String(text), ...range[a]!)
      }
    }

    // Where a dragged offset is shown: one to one inside the travel, resisting beyond it.
    function shown(offset: number, a: number): number {
      const [low, high] = ends(a)
      if (offset < low) return low + resist(offset - low, lengths[a]!, p.give)
      return offset > high ? high + resist(offset - high, lengths[a]!, p.give) : offset
    }

    // Hands CSS how far along its travel it is, 0 at the start. Not clamped, so a stretch past an end shows.
    function progress(): void {
      if (!both) {
        const a = axes[0]!
        const [start, end] = range[a]!
        api.setVar(el, 'progress', short((now()[a]! - start) / (end - start || 1)))
      }
    }

    // Each frame while held or moving: the progress, and the lean into its speed. Leaves the clock once it is
    // at rest and upright.
    function tick(): void {
      progress()
      const amount = reduced() ? 0 : (p.lean ?? (both ? feel().lean : 0))
      const speed = dragging ? tracker.get().x : mover.velocity.x
      const tip = Math.max(-DRAG_LEAN_MAX, Math.min(DRAG_LEAN_MAX, (speed * amount * feel().intensity) / 1000))
      if (amount || tipper.value.rotate) tipper.to({ rotate: tip }, { spring: dragging ? LEAN_HELD : LEAN_FLYING })
      if (!dragging && !flying && !tipper.value.rotate && !tipper.velocity.rotate) {
        frame?.()
        frame = undefined
      }
    }
    const run = () => (frame ??= api.clock.add(tick, 'write'))

    // Goes to a target: at once, or on its spring from a velocity if given, else at the speed it has. CSS
    // and the page learn which point it is heading for; it says juice:snap when it lands, unless caught first.
    function go(target: number[], speed?: number[], event?: string, instant?: boolean): void {
      const name = axes.map((a) => (at[a]! >= 0 ? snaps[a]![at[a]!]!.at : String(Math.round(target[a]!)))).join(' ')
      api.setState(el, 'point', name)
      aim = target
      if (instant) {
        mover.set(pick(target))
        return progress()
      }
      if (event) api.emit(el, event, { at: name })
      const token = ++heading
      flying = true
      mover.to(pick(target), { velocity: speed && pick(speed), spring: p.spring })
      run()
      mover.settled.then(() => {
        if (token == heading) {
          flying = false
          api.emit(el, 'snap', { at: name })
        }
      })
    }

    // Cancels the click that follows a drag or a catch, once. The listener lasts one frame, so a drag let go
    // off the element cannot eat a later real click.
    function swallow(): () => void {
      let leave: (() => void) | undefined
      const off = () => {
        removeEventListener('click', stop, true)
        leave?.()
        unclick = undefined
      }
      const stop = (event: Event) => {
        event.stopPropagation()
        event.preventDefault()
        off()
      }
      addEventListener('click', stop, true)
      leave = api.clock.add(off)
      return off
    }

    // A primary press on an element that may respond. Pressed while its spring is moving, it is caught where it is.
    function down(event: PointerEvent): void {
      if (pointer != null || event.button || !event.isPrimary || disabled(el)) return
      pointer = event.pointerId
      measure()
      origin = [event.clientX, event.clientY]
      base = now()
      caught = flying
      if (flying) {
        flying = false
        heading++
        mover.set(pick(base))
        aim = base
      }
      tracker.reset()
      tracker.add(event.clientX, event.clientY, event.timeStamp)
      listen(true)
    }

    // The pressing pointer moved. Past the slop along the axis it becomes a drag; across it first, the press is
    // handed back to the page. Dragging, it follows one to one and resists past the ends.
    function move(event: PointerEvent): void {
      if (event.pointerId != pointer) return
      tracker.add(event.clientX, event.clientY, event.timeStamp)
      const delta = [event.clientX - origin[0]!, event.clientY - origin[1]!]
      if (!dragging) {
        const verdict = caught ? 1 : decide(delta[0]!, delta[1]!, p.axis)
        if (verdict < 0) {
          listen(false)
          pointer = undefined
          return
        }
        if (!verdict) return
        dragging = true
        try {
          el.setPointerCapture(event.pointerId)
        } catch {
          // A pointer the browser does not know, such as a synthetic one, is followed without capture.
        }
        api.setState(el, 'dragging')
        api.emit(el, 'dragstart')
        run()
      }
      mover.set(pick(base.map((offset, a) => shown(offset + delta[a]!, a))))
    }

    // The pressing pointer let go, or was cancelled with no speed. A drag or a catch springs to the point its
    // landing chooses and the click after it is cancelled; a plain click moves nothing.
    function up(event: PointerEvent): void {
      if (event.pointerId != pointer) return
      const speed = event.type == 'pointerup' ? tracker.get(event.timeStamp) : { x: 0, y: 0 }
      const moved = dragging || caught
      listen(false)
      pointer = undefined
      if (dragging) api.setState(el, 'dragging', false)
      dragging = caught = false
      if (!moved) return
      unclick ??= swallow()
      const current = now()
      const target = current.slice()
      const v = [speed.x, speed.y]
      for (const a of axes) {
        const landing = project(current[a]!, v[a]!, p.coast)
        const offsets = snaps[a]!.map((point) => point.offset)
        if (offsets.length) {
          at[a] = choose(offsets, at[a]! >= 0 ? at[a]! : nearest(offsets, base[a]!), landing, p.finish)
          target[a] = offsets[at[a]!]!
        } else {
          const [low, high] = ends(a)
          at[a] = -1
          target[a] = Math.max(low, Math.min(high, landing))
        }
      }
      go(target, v, 'dragend')
    }

    // Follows the pressing pointer across the page until it lets go.
    const following: [string, (event: PointerEvent) => void][] = [
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', up],
    ]
    const listen = (on: boolean) =>
      following.forEach(([type, fn]) => (on ? document.addEventListener(type, fn as EventListener) : document.removeEventListener(type, fn as EventListener)))

    // Arrows step to the next point along their axis (the left arrow towards the end when the page runs right
    // to left), Home and End jump to the first and last; with no points, steps of DRAG_KEY_STEP.
    function key(event: KeyboardEvent): void {
      const [axis, step] = KEYS[event.key] ?? []
      if (step == null || pointer != null || event.target != el || disabled(el)) return
      const using = axes.filter((a) => axis! < 0 || a == axis)
      if (!using.length) return
      event.preventDefault()
      measure()
      const current = aim.slice()
      const target = current.slice()
      for (const a of using) {
        const [start, end] = range[a]!
        const toward = !a && rtl && Math.abs(step) < 2 ? -step : step
        // A jump searches back from beyond the far end: Home from before the start, End from past the end.
        const from = Math.abs(toward) > 1 ? Math.sign(toward) * Infinity : (current[a]! - start) / (end - start || 1)
        const offsets = snaps[a]!.map((point) => point.offset)
        if (offsets.length) {
          const found = towards(offsets, start, end, from, Math.abs(toward) > 1 ? -Math.sign(toward) : toward)
          if (found >= 0) target[a] = offsets[(at[a] = found)]!
        } else {
          at[a] = -1
          const place = Math.abs(toward) > 1 ? (toward > 0 ? 1 : 0) : Math.max(0, Math.min(1, from + toward * DRAG_KEY_STEP))
          target[a] = start + (end - start) * place
        }
      }
      if (target.some((value, a) => value != current[a])) go(target)
    }

    // Puts it at the snap point juice-at names: at once when attaching, on its spring when the attribute changes.
    function place(attaching?: boolean): void {
      const text = companion(el, 'at') ?? (attaching ? p.at : null)
      if (text == null) return
      measure()
      const names = String(text).trim().split(/\s+/)
      const target = now()
      axes.forEach((a, i) => {
        const found = snaps[a]!.findIndex((point) => point.at == label(names[i] ?? names[0]!))
        if (found >= 0) target[a] = snaps[a]![(at[a] = found)]!.offset
      })
      go(target, undefined, undefined, attaching)
    }

    // Selection and the browser's own drag of images and links are held off while pressed.
    const block = (event: Event) => pointer != null && event.preventDefault()
    const own: [string, (event: any) => void][] = [
      ['pointerdown', down],
      ['keydown', key],
      ['selectstart', block],
      ['dragstart', block],
    ]
    const prefix = config().prefix
    const watcher = new MutationObserver(() => place())

    style?.setProperty('touch-action', TOUCH[p.axis] ?? TOUCH.both!)
    // A knob inside a control that takes focus (a switch) is left to that control's keys.
    if (process.env.NODE_ENV !== 'production' && !el.closest('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')) {
      warn('An element with juice-drag cannot take focus, so its keyboard form cannot be reached. Use a button or add tabindex.', el)
    }
    own.forEach(([type, fn]) => el.addEventListener(type, fn))
    watcher.observe(el, { attributeFilter: [`${prefix}-at`, `data-${prefix}-at`] })
    place(true)

    return () => {
      heading++
      own.forEach(([type, fn]) => el.removeEventListener(type, fn))
      listen(false)
      watcher.disconnect()
      unclick?.()
      frame?.()
      style?.removeProperty('touch-action')
      if (style && !el.getAttribute('style')) el.removeAttribute('style')
    }
  },
}
