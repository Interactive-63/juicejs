// Time scale: slows (or speeds) every Juice JS animation and the clock for a span of real time, then puts
// the rate back, handing over cleanly when slow-downs overlap.
import type { FiredDef } from '../../../core/registry.js'
import { time, unfrozen } from '../../../core/time.js'
import { realTime } from '../../realtime.js'

interface TimeScaleParams {
  /** The rate time runs at meanwhile: 1 is normal. */
  rate: number
}

// The slow-downs running, oldest first, each with its rate and the rate it replaced.
const running: { rate: number; replaced: number }[] = []

// Ends one slow-down. One that ends before a later one hands that one the rate it replaced; the last puts
// that rate back, unless the page's own time.scale() has changed the rate since, which then stays.
function end(mine: { rate: number; replaced: number }): void {
  const i = running.indexOf(mine)
  running.splice(i, 1)
  if (running[i]) running[i]!.replaced = mine.replaced
  else if (unfrozen() == mine.rate) time.scale(mine.replaced)
}

export const timeScale: FiredDef<TimeScaleParams> = {
  name: 'timeScale',
  kind: 'fired',
  defaults: { rate: 0.3, duration: 400 },
  args: ['rate', 'duration'],
  reduced: 'safe',
  // Once a firing, at once or after its delay: the newest slow-down sets the rate for its duration of real
  // time. Stopping it ends it at once. A freeze running meanwhile returns to whichever rate holds when it ends.
  // A rate below 0, or one that is not a number, holds time still.
  play(ctx, p) {
    // Starts the slow-down and returns the handle that ends it.
    const start = () => {
      const mine = { rate: Math.max(p.rate, 0) || 0, replaced: unfrozen() }
      running.push(mine)
      time.scale(mine.rate)
      return realTime(p.duration as number, () => end(mine))
    }
    return ctx.index ? undefined : ctx.delay ? ctx.after(start) : start()
  },
}
