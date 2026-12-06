// press: answers on press-down from the point pressed, sinks a little and comes back when let go. Slide off
// while held and it lets go, as the browser withholds the click; slide back on and it presses again. It is
// also a "when": the binder holds the attribute's blend from juice:press to juice:release.
import { feel } from '../core/feel.js'
import type { AttachedDef } from '../core/registry.js'
import type { SpringSpec } from '../core/spring-input.js'
import { disabled, short } from './shared.js'

// How far it sinks: the feel reference's 0.96, scaled by intensity.
export const PRESS_DEPTH = 0.04
// The spring it goes down on: the feel reference's press speed, with no bounce. It comes back on the press role.
export const PRESS_DOWN: SpringSpec = { response: 228, bounce: 0 }
const PRESS_KEYS = [' ', 'Enter']

export const press: AttachedDef<Record<string, never>> = {
  name: 'press',
  kind: 'attached',
  layer: 'intent',
  defaults: {},
  reduced: 'instant',
  when: 'hold',

  attach(el, _p, api) {
    const mover = api.move(el)
    let pointer: number | undefined
    let key: string | undefined
    let down = false

    // Presses or lets go, at a point in the element's resting box, telling CSS and the binder.
    const sink = (next: boolean, event: Event, x?: number, y?: number) => {
      if (next == down) return
      down = next
      if (next) {
        const box = api.rect(el)
        api.setVar(el, 'press-x', x == null ? 0.5 : short(Math.min(1, Math.max(0, (x - box.left) / box.width || 0))))
        api.setVar(el, 'press-y', y == null ? 0.5 : short(Math.min(1, Math.max(0, (y - box.top) / box.height || 0))))
      }
      api.setState(el, 'pressed', next ? '' : false)
      mover.to({ scale: next ? 1 - PRESS_DEPTH * feel().intensity : 1 }, { spring: next ? PRESS_DOWN : api.feel('press') })
      api.emit(el, next ? 'press' : 'release', { event })
    }

    // The pointer that pressed has moved: over the element it is pressed, off it it is not. Asking the page
    // what is under the pointer agrees with the browser's own click rule.
    const move = (event: PointerEvent) => {
      if (event.pointerId == pointer) {
        const over = el.contains(document.elementFromPoint(event.clientX, event.clientY))
        sink(over, event, event.clientX, event.clientY)
      }
    }

    // The pointer that pressed has let go or been cancelled.
    const up = (event: PointerEvent) => {
      if (event.pointerId == pointer) {
        pointer = undefined
        listen(false)
        sink(false, event)
      }
    }

    // Follows the pressing pointer across the page until it lets go.
    const listen = (on: boolean) =>
      (['pointermove', 'pointerup', 'pointercancel'] as const).forEach((type) =>
        on ? document.addEventListener(type, type == 'pointermove' ? move : up) : document.removeEventListener(type, type == 'pointermove' ? move : up),
      )

    // A primary press on an element that may respond.
    const start = (event: PointerEvent) => {
      if (pointer != null || key || event.button || !event.isPrimary || disabled(el)) return
      pointer = event.pointerId
      listen(true)
      sink(true, event, event.clientX, event.clientY)
    }

    // Space or Enter on the element itself presses at its centre; letting the key go, or losing focus, releases.
    const keydown = (event: KeyboardEvent) => {
      if (event.target == el && PRESS_KEYS.includes(event.key) && !event.repeat && pointer == null && !key && !disabled(el)) {
        key = event.key
        sink(true, event)
      }
    }
    const keyup = (event: KeyboardEvent | FocusEvent) => {
      if (key && (event.type == 'blur' || (event as KeyboardEvent).key == key)) {
        key = undefined
        sink(false, event)
      }
    }

    const own: [string, (event: any) => void][] = [
      ['pointerdown', start],
      ['keydown', keydown],
      ['keyup', keyup],
      ['blur', keyup],
    ]
    own.forEach(([type, fn]) => el.addEventListener(type, fn))
    return () => {
      own.forEach(([type, fn]) => el.removeEventListener(type, fn))
      listen(false)
    }
  },
}
