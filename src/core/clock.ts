// The one frame loop for everything the browser does not run itself. Each frame runs every 'read'
// callback, then 'update', then 'write', so a frame never measures the page after writing to it.
import { config, onChange } from './config.js'
import { rate } from './rate.js'
import { warn } from './warn.js'

export type ClockPhase = 'read' | 'update' | 'write'
/** `dt` and `now` are clock time in ms; `unscaled` is the frame's gap before the time rate applies. */
export type ClockCallback = (dt: number, now: number, unscaled: number) => void

type Subscriber = [phase: ClockPhase, fn: ClockCallback]

// The longest gap one frame may advance by, so a background tab returning does not jump.
export const CLOCK_MAX_DT = 50

const PHASES: ClockPhase[] = ['read', 'update', 'write']
const subscribers = new Set<Subscriber>()

let now = 0
let frame = 0
// When the last frame was drawn, or 0 when the loop has just started.
let last = 0

// Runs one frame with the given gap. A callback added to a phase that is already running waits for the
// next frame, and one removed before its turn is skipped. A callback that throws is reported and the
// rest of the frame carries on.
function tick(gap: number): void {
  const unscaled = Math.min(gap, CLOCK_MAX_DT)
  const dt = unscaled * rate
  now += dt
  for (const phase of PHASES) {
    for (const subscriber of [...subscribers]) {
      if (subscriber[0] == phase && subscribers.has(subscriber)) {
        try {
          subscriber[1](dt, now, unscaled)
        } catch (error) {
          globalThis.reportError?.(error)
        }
      }
    }
  }
}

// Requests the next frame unless one is pending, nothing is subscribed or frames are stepped by hand.
// Unless the loop is carrying on, the first frame has no gap to measure, so it advances by 0: the animation
// timeline's time at the start is not consistent enough across engines to measure from.
function schedule(carryOn?: boolean): void {
  if (!frame && subscribers.size && config().clock != 'manual') {
    if (!carryOn) last = 0
    frame = requestAnimationFrame(loop)
  }
}

// The browser's frame callback. A subscriber that leaves and rejoins during the frame has already
// requested the next one, which is then left alone. A frame asked for before the clock went manual does nothing.
function loop(timestamp: number): void {
  const pending = frame
  if (config().clock != 'manual') tick(timestamp - (last || timestamp))
  last = timestamp
  if (frame == pending) {
    frame = 0
    schedule(true)
  }
}

// Going back to 'auto' picks up whatever a manual clock left waiting.
onChange(schedule)

export const clock = {
  // Adds a callback to every frame in the given phase, starting the loop if it was idle. Returns its remover.
  add(fn: ClockCallback, phase: ClockPhase = 'update'): () => void {
    const subscriber: Subscriber = [phase, fn]
    subscribers.add(subscriber)
    schedule()
    return () => {
      subscribers.delete(subscriber)
      if (!subscribers.size && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }
  },

  // Milliseconds of clock time since it first ran.
  get now(): number {
    return now
  },

  // Whether anything is subscribed, and so would run on the next frame.
  get running(): boolean {
    return subscribers.size > 0
  },

  // Advances one frame by hand, by `ms` clamped like any frame. Only a manual clock can be stepped.
  step(ms: number): void {
    if (config().clock == 'manual') tick(ms)
    else if (process.env.NODE_ENV !== 'production') {
      warn('clock.step() only advances a manual clock; call config({ clock: "manual" }) first.')
    }
  },
}
