// hold: press and hold to confirm. Held still on the element by a pointer, or by Space or Enter, it fills
// --juice-progress in a straight line over its duration, then says juice:hold; let go early, moved or left, it
// says juice:holdcancel and the progress springs back. It is also a "when": the binder plays the attribute's
// blend on juice:hold.
import type { AttachedDef } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { spring, SPRING_PRECISION_SCALE } from '../motion/spring.js'
import { companion, disabled, short } from './shared.js'

// How long a hold takes when juice-hold-duration does not say, in ms.
export const HOLD_DURATION = 600
// How far a pointer may move while holding before the hold is cancelled, in px.
export const HOLD_SLOP = 10
const HOLD_KEYS = [' ', 'Enter']

export interface HoldParams {
  /** ms; by default juice-hold-duration (ms, or seconds written `1s`), else HOLD_DURATION. */
  duration?: number
  /** The progress springing back. */
  spring: SpringInput
}

export const hold: AttachedDef<HoldParams> = {
  name: 'hold',
  kind: 'attached',
  layer: 'intent',
  defaults: { spring: 'press' },
  companions: ['hold-duration'],
  reduced: 'same',
  when: 'play',

  attach(el, p, api) {
    // A fill is drawn from the progress, so it lands finer than a pixel.
    const progress = spring(p.spring, 0, SPRING_PRECISION_SCALE)
    const unwatch = progress.on((value) => api.setVar(el, 'progress', short(value)))
    // The pointer or key holding it, the event that started the hold, and where the pointer pressed.
    let source: number | string | undefined
    let cause: Event | undefined
    let origin = [0, 0]
    let duration = HOLD_DURATION
    let elapsed = 0
    let done = false
    let frame: (() => void) | undefined
    let unclick: (() => void) | undefined

    // Each frame while held: the progress rises in a straight line, and at its end the hold completes.
    function tick(dt: number): void {
      elapsed += dt
      progress.set(Math.min(1, elapsed / duration))
      if (elapsed >= duration) {
        halt()
        done = true
        api.setState(el, 'holding', false)
        api.emit(el, 'hold', { event: cause })
      }
    }

    // Stops counting.
    function halt(): void {
      frame?.()
      frame = undefined
    }

    // Starts a hold from a press or a key, from empty.
    function start(by: number | string, event: Event): void {
      source = by
      cause = event
      elapsed = 0
      done = false
      const written = companion(el, 'hold-duration') ?? ''
      // A number ending in s, though not ms, is in seconds.
      const ms = p.duration ?? parseFloat(written) * (/[\d.]s\s*$/.test(written) ? 1000 : 1)
      duration = ms > 0 ? ms : HOLD_DURATION
      progress.set(0)
      api.setState(el, 'holding')
      frame = api.clock.add(tick)
      listen(true)
    }

    // The hold ends. Short of complete it is cancelled; complete, the click that follows is cancelled once.
    // Either way the progress springs back.
    function end(event: Event): void {
      if (source == null) return
      source = undefined
      listen(false)
      halt()
      if (done) unclick ??= swallow()
      else {
        api.setState(el, 'holding', false)
        api.emit(el, 'holdcancel', { event })
      }
      progress.to(0, { spring: p.spring })
    }

    // Cancels the click that follows a completed hold, once. The listener lasts one frame, so a hold let go off
    // the element cannot eat a later real click.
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

    // A primary press on an element that may respond.
    const down = (event: PointerEvent) => {
      if (source == null && !event.button && event.isPrimary && !disabled(el)) {
        origin = [event.clientX, event.clientY]
        start(event.pointerId, event)
      }
    }

    // The holding pointer moved: past the slop, or off the element, a hold not yet complete is cancelled.
    // Asking the page what is under the pointer agrees with the browser's own idea of leaving.
    const move = (event: PointerEvent) => {
      if (event.pointerId != source || done) return
      const away = Math.hypot(event.clientX - origin[0]!, event.clientY - origin[1]!) > HOLD_SLOP
      if (away || !el.contains(document.elementFromPoint(event.clientX, event.clientY))) end(event)
    }

    // The holding pointer let go or was cancelled.
    const up = (event: PointerEvent) => event.pointerId == source && end(event)

    // Space or Enter on the element itself holds it. Their default is held off, repeats included, so a key
    // never clicks it.
    const keydown = (event: KeyboardEvent) => {
      if (event.target != el || !HOLD_KEYS.includes(event.key) || disabled(el)) return
      event.preventDefault()
      if (source == null && !event.repeat) start(event.key, event)
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.key == source) {
        event.preventDefault()
        end(event)
      }
    }

    // Losing focus, or the window losing it, ends a hold.
    const blur = (event: Event) => (event.target == el || event.target == window) && end(event)

    // Follows the holding pointer across the page until it lets go.
    const following: [string, (event: any) => void][] = [
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', up],
    ]
    const listen = (on: boolean) => {
      following.forEach(([type, fn]) => (on ? document.addEventListener(type, fn) : document.removeEventListener(type, fn)))
      on ? addEventListener('blur', blur) : removeEventListener('blur', blur)
    }

    // The context menu a long press opens, selection and the browser's own drag are held off while held.
    const block = (event: Event) => source != null && event.preventDefault()
    const own: [string, (event: any) => void][] = [
      ['pointerdown', down],
      ['keydown', keydown],
      ['keyup', keyup],
      ['blur', blur],
      ['contextmenu', block],
      ['selectstart', block],
      ['dragstart', block],
    ]
    own.forEach(([type, fn]) => el.addEventListener(type, fn))

    return () => {
      own.forEach(([type, fn]) => el.removeEventListener(type, fn))
      listen(false)
      halt()
      unwatch()
      progress.stop()
      unclick?.()
    }
  },
}
