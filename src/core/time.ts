// The time controller: the rate the clock and every running handle go at, and freezing everything for a moment.
import { clock } from './clock.js'
import { rate, setRate } from './rate.js'
import type { Handle } from './registry.js'
import { warn } from './warn.js'

// Each running handle and its direction: 1 forwards, -1 once turned round, further from 0 once hurried.
const live = new Map<Handle, number>()

// How much faster a handle goes each time it is hurried.
const HURRY = 2

let restore = 1
let frozenFor = 0
let thaw: (() => void) | undefined

// Sets the rate on the clock and on every running handle, each in its own direction.
function apply(next: number): void {
  setRate(next)
  live.forEach((direction, handle) => (handle.playbackRate = next * direction))
}

// Puts a handle under time's control at the current rate, running in the given direction, until it ends
// either way. A handle already at that rate is left alone.
export function track(handle: Handle, direction = 1): Handle {
  const next = rate * direction
  live.set(handle, direction)
  if (handle.playbackRate != next) handle.playbackRate = next
  const drop = () => live.delete(handle)
  handle.finished.then(drop, drop)
  return handle
}

// Turns a handle round and keeps it under time's control running the other way, so a later scale or
// freeze does not send it forwards again.
export function turn(handle: Handle): void {
  const direction = live.get(handle) ?? 1
  handle.reverse!()
  track(handle, -direction)
}

// Speeds a handle up the way it is going, still under time's control.
export function hurry(handle: Handle): void {
  track(handle, (live.get(handle) ?? 1) * HURRY)
}

// The rate time runs at once no freeze holds it: the rate a freeze returns to, or the current one.
export function unfrozen(): number {
  return thaw ? restore : rate
}

export const time = {
  // The current rate.
  get rate(): number {
    return rate
  },

  // Sets the rate. Time cannot run backwards, so a negative rate is held at 0. During a freeze this is
  // the rate the freeze returns to.
  scale(next: number): void {
    if (process.env.NODE_ENV !== 'production' && next < 0) warn(`time.scale(${next}) is below 0; holding time at 0.`)
    next = Math.max(next, 0)
    if (thaw) restore = next
    else apply(next)
  },

  // Holds everything still for `ms` of real time, counted on the clock, then returns to the rate it
  // replaced. A freeze that overlaps another runs to whichever ends later.
  freeze(ms: number): void {
    if (!thaw) {
      restore = rate
      apply(0)
      thaw = clock.add((_dt, _now, unscaled) => {
        if ((frozenFor -= unscaled) <= 0) {
          // Off the clock, which gives nothing back, so the freeze is over too.
          thaw = thaw!() as undefined
          apply(restore)
        }
      })
    }
    frozenFor = Math.max(frozenFor, ms) || 0
  },
}
