// Event: tells the page something happened, as a bubbling event on each target, so a "when" elsewhere can follow.
import type { FiredDef } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'

interface EventParams {
  /** The event's type, heard by `juice-on-<name>`. */
  name: string
  /** Passed as written, so an array is not rolled as a range. */
  detail?: unknown
}

export const event: FiredDef<EventParams> = {
  name: 'event',
  kind: 'fired',
  defaults: { name: '' },
  args: ['name'],
  raw: ['detail'],
  reduced: 'safe',
  // Dispatches the event at once, or after its delay. With no name there is nothing to say.
  play(ctx, p) {
    if (!p.name) {
      if (process.env.NODE_ENV !== 'production') warn('event needs a name, so it does nothing.')
      return
    }
    // Sends the event from the target; one that cannot carry events is left alone.
    const send = () => void (ctx.el as EventTarget).dispatchEvent?.(new CustomEvent(p.name, { bubbles: true, detail: p.detail }))
    return ctx.delay ? ctx.after(send) : send()
  },
}
