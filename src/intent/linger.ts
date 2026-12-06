// linger: a life that waits for the visitor. It counts its life on the clock and hands CSS the share used as
// --juice-life, its own name so it can share an element with a drag's --juice-progress, pausing
// while a pointer is on the element, focus is inside it or the page is hidden. Carrying on, at least half its life
// is left, so a message read to its last second does not vanish as the pointer moves off. At the end it says
// juice:expire once.
import type { AttachedDef } from '../core/registry.js'
import { short } from './shared.js'

// A life when the attribute gives none, in ms (the specimen's message).
export const LINGER_LIFE = 4000

export const linger: AttachedDef<{ life: number }> = {
  name: 'linger',
  kind: 'attached',
  layer: 'intent',
  defaults: { life: LINGER_LIFE },
  args: ['life'],
  reduced: 'same',

  attach(el, p, api) {
    // The pointers on it, a finger pressed on it included, and whether focus is inside it.
    const over = new Set<number>()
    let inside = el.contains(document.activeElement)
    let used = 0
    let paused = false
    let frame: (() => void) | undefined

    // Hands CSS the share of its life used.
    const show = () => api.setVar(el, 'life', short(Math.min(1, used / p.life)))

    // Each frame it is not paused: its life runs, and at its end it expires and stops.
    function tick(dt: number): void {
      used += dt
      show()
      if (used >= p.life) {
        halt()
        api.emit(el, 'expire')
      }
    }
    const halt = () => {
      frame?.()
      frame = undefined
    }

    // Pauses or carries on as the pointers, focus and the page say. Carrying on gives back at least half its life.
    function update(): void {
      const pause = over.size > 0 || inside || document.hidden
      if (pause == paused || used >= p.life) return
      paused = pause
      if (pause) halt()
      else {
        used = Math.min(used, p.life / 2)
        show()
        frame = api.clock.add(tick)
      }
    }

    const own: [string, (event: any) => void][] = [
      ['pointerenter', (event: PointerEvent) => over.add(event.pointerId) && update()],
      ['pointerleave', (event: PointerEvent) => over.delete(event.pointerId) && update()],
      ['focusin', () => ((inside = true), update())],
      ['focusout', (event: FocusEvent) => ((inside = el.contains(event.relatedTarget as Node | null)), update())],
    ]
    own.forEach(([type, fn]) => el.addEventListener(type, fn))
    document.addEventListener('visibilitychange', update)
    show()
    // It starts as if carrying on from a pause, so it runs at once unless something already holds it.
    paused = true
    update()

    return () => {
      own.forEach(([type, fn]) => el.removeEventListener(type, fn))
      document.removeEventListener('visibilitychange', update)
      halt()
    }
  },
}
