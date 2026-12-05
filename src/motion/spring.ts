// The spring in both forms: stepped on the clock for anything that moves, and closed for a value at any moment.
import { clock } from '../core/clock.js'
import { reduced } from '../core/reduced.js'
import type { Spring } from '../core/registry.js'
import { resolveSpring, type SpringInput, type SpringSpec } from '../core/spring-input.js'
import { settleSeconds, solveSpring } from './solve.js'

// How close to the target, in the units driven, counts as there: pixels and degrees, then scale factors.
export const SPRING_PRECISION = 0.01
export const SPRING_PRECISION_SCALE = 0.0001
// At rest the speed must also be under the precision times this, per second.
const SPRING_REST_SPEED_FACTOR = 10

// Value `ms` after release of a spring travelling from `from` to `to`, released at `velocity` units per second.
export function springAt(input: SpringInput, ms: number, from = 0, to = 1, velocity = 0): number {
  return to + solveSpring(resolveSpring(input), from - to, velocity, ms / 1000).x
}

// Milliseconds until the spring stays within the settle epsilon of its travel.
export function settleTime(input: SpringInput, from = 0, to = 1, velocity = 0): number {
  return settleSeconds(resolveSpring(input), from - to, velocity) * 1000
}

// A number that springs to each target from where it is, at the speed it has. It is on the clock only
// while moving, and comes to a real rest exactly on its target.
export function spring(input?: SpringInput, start = 0, precision = SPRING_PRECISION): Spring {
  let value = start
  let velocity = 0
  let target = start
  let spec: SpringSpec
  let leave: (() => void) | undefined
  let settled: Promise<void> | undefined
  let done: (() => void) | undefined
  const listeners = new Set<(value: number, velocity: number) => void>()

  // Tells every listener the value has changed.
  const emit = () => listeners.forEach((fn) => fn(value, velocity))

  // Leaves the clock and resolves anyone waiting for rest.
  const halt = () => {
    leave?.()
    done?.()
    leave = settled = done = undefined
  }

  // One frame: the exact state `dt` later, or the landing once inside the precision.
  const step = (dt: number) => {
    if (!dt) return
    const next = solveSpring(spec, value - target, velocity, dt / 1000)
    if (Math.abs(next.x) < precision && Math.abs(next.v) < precision * SPRING_REST_SPEED_FACTOR) {
      value = target
      velocity = 0
      halt()
    } else {
      value = target + next.x
      velocity = next.v
    }
    emit()
  }

  const self: Spring = {
    get value() {
      return value
    },
    get velocity() {
      return velocity
    },
    get target() {
      return target
    },
    // A promise for the next rest, made when first asked for. At rest already, it is resolved.
    get settled() {
      return leave ? (settled ??= new Promise((resolve) => (done = resolve))) : Promise.resolve()
    },

    // Springs to a new target. Under reduced motion it arrives at once, as set() does.
    to(next, opts) {
      target = next
      spec = resolveSpring(opts?.spring ?? input)
      velocity = opts?.velocity ?? velocity
      if (reduced()) return self.set(next)
      leave ??= clock.add(step)
      return self
    },

    // Jumps to a value with no motion and stays there.
    set(next) {
      value = target = next
      velocity = 0
      halt()
      emit()
      return self
    },

    // Calls fn on every change of value. Returns its remover.
    on(fn) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },

    // Freezes where it is and leaves the clock.
    stop: halt,
  }
  return self
}
