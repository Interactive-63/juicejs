// patience: a short wait shows nothing, a longer one shows it is waiting. On an element the author marks
// aria-busy="true", it sets data-juice-waiting once the wait has lasted the patience role's time, and keeps it at
// least `min` so a placeholder never flashes.
import type { AttachedDef } from '../core/registry.js'

// The least time the waiting state is shown once set, in ms.
export const PATIENCE_MIN = 300

export const patience: AttachedDef<{ min: number; patience?: number }> = {
  name: 'patience',
  kind: 'attached',
  layer: 'intent',
  defaults: { min: PATIENCE_MIN },
  args: ['min'],
  reduced: 'same',

  attach(el, p, api) {
    let busy = false
    let waiting = false
    // ms of the wait left before it shows, and ms it has been shown.
    let delay = 0
    let shown = 0
    let frame: (() => void) | undefined

    // Stops showing it is waiting.
    const done = () => {
      waiting = false
      api.setState(el, 'waiting', false)
    }

    // Counts on the clock while anything is counting: the wait before it shows, or the time shown up to `min`.
    // Shown long enough and no longer busy, it ends.
    function tick(dt: number): void {
      if (waiting) shown += dt
      else if (busy && (delay -= dt) <= 0) {
        waiting = true
        shown = 0
        api.setState(el, 'waiting')
      }
      if (waiting && !busy && shown >= p.min) done()
      if (!(waiting ? shown < p.min : busy)) {
        frame?.()
        frame = undefined
      }
    }

    // aria-busy changed. Busy again while shown keeps it shown.
    function check(): void {
      const now = el.getAttribute('aria-busy') == 'true'
      if (now == busy) return
      busy = now
      if (busy && !waiting) delay = p.patience ?? api.feel('patience')
      if (!busy && waiting && shown >= p.min) done()
      if (waiting ? shown < p.min : busy) frame ??= api.clock.add(tick)
    }

    const watcher = new MutationObserver(check)
    watcher.observe(el, { attributeFilter: ['aria-busy'] })
    check()
    return () => {
      watcher.disconnect()
      frame?.()
    }
  },
}
