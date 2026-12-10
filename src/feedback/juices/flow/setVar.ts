// Set var: hands the author's CSS a value through a custom property on the target, for good or for a while. The
// one fired juice that writes inline style, because the author asked for exactly that.
import type { FiredDef, Handle } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'

interface SetVarParams {
  /** With or without the leading `--`. */
  name: string
  /** Passed as written, so an array is not rolled as a range. */
  value?: unknown
}

export const setVar: FiredDef<SetVarParams> = {
  name: 'setVar',
  kind: 'fired',
  defaults: { name: '', duration: 0 },
  args: ['name', 'value'],
  raw: ['value'],
  motion: 'safe',
  // Sets the property at once, or after its delay. Above a duration of 0 the inline value it replaced is put back,
  // or the property removed if there was none, when the duration has passed or the run is stopped.
  play(ctx, p) {
    const el = ctx.el as HTMLElement
    if (!p.name || p.value == null || !el.style) {
      if (process.env.NODE_ENV !== 'production' && el.style) warn('setVar needs a name and a value, so it does nothing.')
      return
    }
    const name = p.name.startsWith('--') ? p.name : `--${p.name}`
    // Sets the value, and for a while returns the wait that puts the old one back.
    const start = (): Handle | void => {
      const before = el.style.getPropertyValue(name)
      el.style.setProperty(name, String(p.value))
      if (p.duration) {
        // Puts the replaced inline value back, or removes the property and an emptied style attribute.
        const back = () => {
          if (before) el.style.setProperty(name, before)
          else {
            el.style.removeProperty(name)
            if (!el.getAttribute('style')) el.removeAttribute('style')
          }
        }
        const wait = ctx.timer(p.duration as number)
        wait.finished.then(back, back)
        return wait
      }
    }
    return ctx.delay ? ctx.after(start) : start()
  },
}
