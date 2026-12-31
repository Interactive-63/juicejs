// smooth: a number that arrives in jumps is shown arriving smoothly. The source attribute is the target and the
// display follows it on a spring, handed to CSS and, on <progress> and <meter>, written as their value.
import type { AttachedDef } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { spring } from './spring.js'

// How close counts as landed, as a share of the range, so it lands without a visible step.
export const SMOOTH_PRECISION = 1e-4

export const smooth: AttachedDef<{ from: string; spring: SpringInput }> = {
  name: 'smooth',
  kind: 'attached',
  layer: 'motion',
  defaults: { from: 'data-value', spring: 'follow' },
  args: ['from'],
  reduced: 'instant',

  attach(el, p, api) {
    const bar = el instanceof HTMLProgressElement || el instanceof HTMLMeterElement ? el : undefined
    const range = bar ? bar.max - ((bar as HTMLMeterElement).min ?? 0) : 1
    // The source as a number; NaN when missing or not a number, which is ignored.
    const read = () => parseFloat(el.getAttribute(p.from) ?? '')
    const first = read()
    const value = spring(p.spring, isNaN(first) ? (bar?.value ?? 0) : first, SMOOTH_PRECISION * (range || 1))

    // The source as it reads once the bar is written. A bar's value property writes its value attribute, so when
    // that attribute is the source the write comes back as a change and must not be taken for a new target. It is
    // read back, since an engine may not write the number as it was given.
    let shown = NaN

    // Shows the display: to CSS, to six figures, and as the bar's own value.
    const show = (n: number) => {
      api.setVar(el, 'value', +n.toPrecision(6))
      if (bar) {
        bar.value = n
        shown = read()
      }
    }

    const off = value.on(show)
    const watcher = new MutationObserver(() => {
      const next = read()
      if (!isNaN(next) && next != shown) value.to(next)
    })
    if (!isNaN(first)) show(first)
    watcher.observe(el, { attributeFilter: [p.from] })
    return () => {
      watcher.disconnect()
      off()
      value.stop()
      // A bar caught part way is left at the number it was heading for.
      if (bar && value.value != value.target) bar.value = value.target
    }
  },
}
