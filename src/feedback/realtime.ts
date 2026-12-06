// A wait counted in real time on the clock, for the time juices, whose own ends must not be stretched or
// held by the rate they set.
import { clock } from '../core/clock.js'
import type { Handle } from '../core/registry.js'

// A handle that ends once `ms` of real time has passed on the clock, or at once on cancel or finish, calling
// `end` once either way. Its rate, pause and play do nothing, so time's own control cannot stretch it.
export function realTime(ms: number, end?: () => void): Handle {
  let settle!: () => void
  let left = ms
  let live = true
  // Ends the wait once: off the clock, finished settled, then the end called.
  const over = () => {
    if (live) {
      live = false
      remove()
      settle()
      end?.()
    }
  }
  const remove = clock.add((_dt, _now, unscaled) => !((left -= unscaled) > 0) && over())
  return {
    finished: new Promise<void>((resolve) => (settle = resolve)),
    cancel: over,
    finish: over,
    pause() {},
    play() {},
    playbackRate: 1,
  }
}
