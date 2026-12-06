// toward: which way the visitor just went. The attribute's value is a place (a tab, a step, a page); when the author
// changes it, CSS learns whether it went on or back, so content can come in from that side.
import { config } from '../core/config.js'
import type { AttachedDef } from '../core/registry.js'
import { companion } from './shared.js'

// Which way a value moved: 1 on, -1 back, 0 the same. Two numbers compare as numbers; anything else as text whose
// runs of digits compare as numbers, so tab-10 comes after tab-2.
export function direction(from: string, to: string): number {
  const numbers = from.trim() && to.trim() && isFinite(+from) && isFinite(+to)
  return Math.sign(numbers ? +to - +from : to.localeCompare(from, undefined, { numeric: true }))
}

export const toward: AttachedDef<Record<string, never>> = {
  name: 'toward',
  kind: 'attached',
  layer: 'intent',
  defaults: {},
  reduced: 'same',
  state: true,

  attach(el, _p, api) {
    const prefix = config().prefix
    let last = companion(el, 'toward')

    // The value changed: the direction is set before the page hears of it. The first value and an unchanged one
    // set nothing.
    const watcher = new MutationObserver(() => {
      const next = companion(el, 'toward')
      const way = last == null || next == null ? 0 : direction(last, next)
      const from = last
      last = next
      if (!way) return
      const went = way > 0 ? 'next' : 'back'
      api.setVar(el, 'toward', way)
      api.setState(el, 'went', went)
      api.emit(el, 'toward', { from, to: next })
    })
    watcher.observe(el, { attributeFilter: [`${prefix}-toward`, `data-${prefix}-toward`] })
    return () => watcher.disconnect()
  },
}
