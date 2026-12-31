// Count up: a figure counts from its number to a new one, formatted for the page's language.
import type { FiredDef } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'
import { attr, numberIn, onlyText, tick } from '../../text.js'

interface CountUpParams {
  /** By default the element's juice-to. */
  to?: number | string
  /** By default the number the element shows, else 0. */
  from?: number
  decimals: number
  /** By default the page's language. */
  locale?: string
}

export const countUp: FiredDef<CountUpParams> = {
  name: 'countUp',
  kind: 'fired',
  defaults: { duration: 800, decimals: 0 },
  args: ['to', 'duration'],
  reduced: 'safe',
  // Writes the number to the element's text each clock frame on a cubic ease-out, ending on exactly `to`. Under
  // reduced motion, or with no duration, it writes the end at once. Stopped part way it keeps the number it
  // shows, so the next count carries on from there; finished, it writes the end.
  play(ctx, p) {
    // Starts the count, or writes its end, and returns the handle that ends with it.
    const start = () => {
      const el = ctx.el
      const to = numberIn(String(p.to ?? attr(el, 'to')))
      if (isNaN(to) || !onlyText(el)) {
        if (process.env.NODE_ENV !== 'production') {
          warn('countUp needs a number to count to (to, or juice-to on the element) and an element holding only text, so it is skipped.', el)
        }
        return
      }
      const from = p.from ?? (numberIn(el.textContent) || 0)
      const format = new Intl.NumberFormat(p.locale ?? (document.documentElement.lang || undefined), {
        minimumFractionDigits: p.decimals,
        maximumFractionDigits: p.decimals,
      })
      // Writes the number a share of the way through the count.
      const write = (share: number) => {
        el.textContent = format.format(share < 1 ? from + (to - from) * (1 - (1 - share) ** 3) : to)
      }
      if (ctx.reduced || !p.duration) return write(1)
      return tick(p.duration as number, write)
    }
    return ctx.delay ? ctx.after(start) : start()
  },
}
