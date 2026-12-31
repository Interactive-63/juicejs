// follow: an element trails the mouse, or another element, on a spring, leaning into its own speed. Its centre
// goes to the thing followed plus the offsets, measured from its resting box.
import { feel } from '../core/feel.js'
import { reduced } from '../core/reduced.js'
import type { AttachedDef } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { flush, watch } from './writer.js'

// The furthest it leans, in degrees.
export const FOLLOW_LEAN_MAX = 16

export interface FollowParams {
  /** A selector for the element to follow, matched outwards from this one; none follows the mouse. */
  target: string
  x: number
  y: number
  /** Degrees per 1,000 px a second; by default the lean role. */
  lean?: number
  spring: SpringInput
}

export const follow: AttachedDef<FollowParams> = {
  name: 'follow',
  kind: 'attached',
  layer: 'motion',
  defaults: { target: '', x: 0, y: 0, spring: 'follow' },
  args: ['target'],
  reduced: 'instant',

  attach(el, p, api) {
    const mover = api.move(el)
    const undo: (() => void)[] = []
    let frame: (() => void) | undefined
    let found: Element | undefined

    // Each frame while it moves: leans into its own horizontal speed, and leaves the clock once at rest.
    const tick = () => {
      const { x, y } = mover.velocity
      const lean = (x * (p.lean ?? feel().lean) * feel().intensity) / 1000
      mover.set({ rotate: Math.max(-FOLLOW_LEAN_MAX, Math.min(FOLLOW_LEAN_MAX, lean)) })
      if (!x && !y) {
        frame?.()
        frame = undefined
      }
    }

    // Takes its centre to a point plus the offsets: at once, or on its spring from where it is.
    const go = (left: number, top: number, instant?: boolean) => {
      const box = api.rect(el)
      const target = { x: left + p.x - box.left - box.width / 2, y: top + p.y - box.top - box.height / 2 }
      if (instant) {
        mover.set(target)
        flush(el)
      } else {
        mover.to(target, { spring: p.spring })
        frame ??= api.clock.add(tick)
      }
    }

    if (!p.target) {
      // The mouse or a pen. Idle until the first move, which places it at once.
      if (reduced()) return () => {}
      let idle = true
      api.setState(el, 'idle')
      undo.push(
        api.pointer.subscribe(() => {
          const { x, y, type } = api.pointer
          if ((type != 'mouse' && type != 'pen') || !isFinite(x)) return
          if (idle) api.setState(el, 'idle', false)
          go(x, y, idle)
          idle = false
        }),
      )
    } else {
      // Another element: the first match inside its parent, else its grandparent, and so on outwards.
      for (let scope = el.parentElement; scope && !found; scope = scope.parentElement) {
        found = [...scope.querySelectorAll(p.target)].find((match) => !el.contains(match) && !match.contains(el))
      }
      if (!found) {
        if (process.env.NODE_ENV !== 'production') warn(`juice-follow found nothing matching "${p.target}" around it.`, el)
        return () => {}
      }
      const target = found
      let offset = [0, 0]
      // The target's resting centre plus whatever Juice JS moves it by. A hidden target has no box, so it stays put.
      const place = (instant?: boolean) => {
        const box = api.rect(target)
        if (box.width || box.height) go(box.left + box.width / 2 + offset[0]!, box.top + box.height / 2 + offset[1]!, instant)
      }
      place(true)
      // The page scrolled or resized: the target is measured again and followed on the spring. Heard only once
      // something has been measured, so the kept boxes have been forgotten by then: some browsers call a window's
      // listeners in the order they were added.
      const replace = () => place()
      undo.push(
        watch(target, (x, y) => {
          offset = [x, y]
          place()
        }),
      )
      addEventListener('resize', replace)
      document.addEventListener('scroll', replace, { capture: true, passive: true })
      undo.push(() => {
        removeEventListener('resize', replace)
        document.removeEventListener('scroll', replace, { capture: true })
      })
    }
    return () => {
      undo.forEach((fn) => fn())
      frame?.()
    }
  },
}
