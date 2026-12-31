// Scramble: text resolves left to right out of random glyphs, as a decoder's display does.
import type { FiredDef, Handle } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'
import { label, onlyText, tick } from '../../text.js'

interface ScrambleParams {
  /** The glyphs shown in place of the characters not yet revealed. */
  chars: string
}

// How often the unrevealed glyphs change, in ms of clock time.
const SCRAMBLE_STEP_MS = 40
// The characters scrambled: every one but spaces and line breaks, which keep the text's shape.
const SCRAMBLED = /\S/g
// The last scramble of each element.
const runs = new WeakMap<Element, Handle>()

export const scramble: FiredDef<ScrambleParams> = {
  name: 'scramble',
  kind: 'fired',
  defaults: { duration: 600, chars: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' },
  args: ['duration'],
  reduced: 'skip',
  // Reveals the text left to right over the duration on the clock, the rest showing glyphs drawn from `chars`
  // that change every SCRAMBLE_STEP_MS. Readers hear the real text through a label for the run. Finished or
  // stopped, the real text is back. One still running on the element is stopped first, so its glyphs are never
  // taken for the text.
  play(ctx, p) {
    // Starts the scramble and returns the handle that ends with it.
    const start = () => {
      const el = ctx.el
      if (!onlyText(el)) {
        if (process.env.NODE_ENV !== 'production') warn('scramble acts on an element holding only text, so it is skipped.', el)
        return
      }
      runs.get(el)?.cancel()
      const real = el.textContent ?? ''
      const chars = String(p.chars)
      const unlabel = label(el, real)
      let glyphs = real
      let drawn = -1
      const run = tick(
        p.duration as number,
        (share) => {
          const step = Math.floor((share * (p.duration as number)) / SCRAMBLE_STEP_MS)
          if (step != drawn) {
            drawn = step
            glyphs = real.replace(SCRAMBLED, () => chars[Math.floor(ctx.rand() * chars.length)]!)
          }
          const shown = Math.floor(share * real.length)
          el.textContent = real.slice(0, shown) + glyphs.slice(shown)
        },
        () => {
          el.textContent = real
          unlabel()
        },
      )
      runs.set(el, run)
      return run
    }
    return ctx.delay ? ctx.after(start) : start()
  },
}
