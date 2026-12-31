// Freeze: holds every Juice JS animation and the clock still for a moment, as a hit stop does.
import type { FiredDef } from '../../../core/registry.js'
import { time } from '../../../core/time.js'
import { realTime } from '../../realtime.js'

export const freeze: FiredDef<{}> = {
  name: 'freeze',
  kind: 'fired',
  defaults: { duration: 60 },
  args: ['duration'],
  reduced: 'safe',
  // Once a firing, at once or after its delay: there is one time. Its handle ends after its own duration of
  // real time, even when another freeze holds the page still for longer; stopping it leaves the freeze to run
  // out.
  play(ctx, p) {
    // Freezes the page and returns the handle that ends with it.
    const start = () => (time.freeze(p.duration as number), realTime(p.duration as number))
    return ctx.index ? undefined : ctx.delay ? ctx.after(start) : start()
  },
}
