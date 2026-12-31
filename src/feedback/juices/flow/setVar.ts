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

// The last timed run of each name on each element.
const runs = new WeakMap<Element, Record<string, Handle>>()

export const setVar: FiredDef<SetVarParams> = {
  name: 'setVar',
  kind: 'fired',
  defaults: { name: '', duration: 0 },
  args: ['name', 'value'],
  raw: ['value'],
  reduced: 'safe',
  // Sets the property at once, or after its delay. Above a duration of 0 the inline value it replaced is put back,
  // or the property removed if there was none, when the duration has passed or the run is stopped. A newer play of
  // the same name ends the one before it first, so what is put back is always the author's.
  play(ctx, p) {
    const el = ctx.el as HTMLElement
    if (!p.name || p.value == null || !el.style) {
      if (process.env.NODE_ENV !== 'production' && el.style) warn('setVar needs a name and a value, so it does nothing.')
      return
    }
    const name = p.name.startsWith('--') ? p.name : `--${p.name}`
    // Sets the value, and for a while returns the wait that puts the old one back.
    const start = (): Handle | void => {
      const names = runs.get(el) ?? {}
      runs.set(el, names)
      names[name]?.cancel()
      const before = el.style.getPropertyValue(name)
      el.style.setProperty(name, String(p.value))
      if (p.duration) {
        // Puts the replaced inline value back, an empty one removing the property, and an emptied style attribute goes.
        return (names[name] = ctx.timer(p.duration as number, () => {
          el.style.setProperty(name, before)
          if (!el.getAttribute('style')) el.removeAttribute('style')
        }))
      }
    }
    return ctx.delay ? ctx.after(start) : start()
  },
}
