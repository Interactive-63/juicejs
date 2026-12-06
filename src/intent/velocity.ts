// Intent's functions: how fast the hand was moving, where a release is heading, and how far a drag past a
// limit is shown. Pure numbers; nothing here touches the page.
import { feel } from '../core/feel.js'

// Samples older than this, behind the newest, are dropped.
export const VELOCITY_WINDOW = 100
// A newest sample older than this when the speed is read means the hand stopped before letting go.
export const VELOCITY_STALE = 50
// Samples closer together than this give no speed, so two events a moment apart cannot throw (the feel
// reference's tracker).
export const VELOCITY_MIN_SPAN = 8

/** Recent positions of the hand, read as a speed in pixels a second. */
export interface Velocity {
  add(x: number, y: number, time: number): void
  get(now?: number): { x: number; y: number }
  reset(): void
}

// A tracker of the hand's recent positions. Times are an event's timeStamp. get() judges staleness against
// `now`, by default the animation timeline's time; a release passes its own event's timeStamp, since the
// timeline stands still on a page with nothing animating.
export function velocity(): Velocity {
  let samples: [x: number, y: number, time: number][] = []
  return {
    add(x, y, time) {
      samples.push([x, y, time])
      while (time - samples[0]![2] > VELOCITY_WINDOW) samples.shift()
    },
    get(now = (globalThis.document?.timeline?.currentTime as number | null) ?? NaN) {
      const first = samples[0]
      const last = samples[samples.length - 1]
      const span = last && first ? last[2] - first[2] : 0
      if (!last || !first || span < VELOCITY_MIN_SPAN || now - last[2] > VELOCITY_STALE) return { x: 0, y: 0 }
      return { x: ((last[0] - first[0]) / span) * 1000, y: ((last[1] - first[1]) / span) * 1000 }
    },
    reset() {
      samples = []
    },
  }
}

// Where a thing at `position` moving at `velocity` per second is heading: every release is judged on it.
export function project(position: number, velocity: number, coast = feel().coast): number {
  return position + (velocity * coast) / 1000
}

// How far a drag `past` px beyond a limit is shown, for a track `size` px long: the feel reference's
// formula. The sign of `past` is kept, so a drag past either end resists.
export function resist(past: number, size: number, give = feel().give): number {
  if (!(size > 0)) return 0
  return Math.sign(past) * (1 - 1 / ((Math.abs(past) * give) / size + 1)) * size
}
