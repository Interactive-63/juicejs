// Toggle class: hands the author's CSS a class, for good with a duration of 0, or for a while.
import type { FiredDef, Handle } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'

interface ToggleClassParams {
  class: string
}

export const toggleClass: FiredDef<ToggleClassParams> = {
  name: 'toggleClass',
  kind: 'fired',
  defaults: { class: '', duration: 0 },
  args: ['class', 'duration'],
  reduced: 'safe',
  // At a duration of 0 the class is toggled. Above 0 it is added, then removed once the duration has passed or
  // the run is stopped. In a hold it is added, and the handle's reverse takes it off again. Either way a class
  // that was there before the play stays.
  play(ctx, p) {
    const list = (ctx.el as Element).classList
    if (!p.class || !list) {
      if (process.env.NODE_ENV !== 'production' && !p.class) warn('toggleClass needs a class, so it does nothing.')
      return
    }
    // Set once the class is taken off, so an add still waiting on its delay never lands.
    let off = false
    // The class this play put on, if it was not there already.
    let mine: string[] = []
    // Takes off a class this play added, for good.
    const remove = () => {
      off = true
      list.remove(...mine)
    }
    // Adds or toggles the class, and for a timed add returns the wait that removes it.
    const start = (): Handle | void => {
      if (off) return
      if (!ctx.hold && !p.duration) return void list.toggle(p.class)
      if (!list.contains(p.class)) list.add(...(mine = [p.class]))
      if (!ctx.hold) return ctx.timer(p.duration as number, remove)
    }
    const handle = ctx.delay ? ctx.after(start) : start()
    if (!ctx.hold) return handle
    // Held: it stays added until the hold is released or the run stopped.
    const undo = () => (handle?.cancel(), remove())
    return {
      finished: handle?.finished ?? Promise.resolve(),
      cancel: undo,
      reverse: undo,
      finish: () => handle?.finish(),
      pause: () => handle?.pause(),
      play: () => handle?.play(),
      playbackRate: 1,
    }
  },
}
