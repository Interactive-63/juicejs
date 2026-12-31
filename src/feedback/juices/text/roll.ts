// Roll: a figure rolls digit by digit to its new value, the way the number changed, the smallest place first.
import type { FiredDef, Handle } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'
import { attr, label, onlyText, shownNumber, span } from '../../text.js'

interface RollParams {
  /** The new text, written as it should show (`1,250`). By default the element's juice-to. */
  to?: string | number
}

// Stands for a place one of the two texts does not have. It takes up a line and no width.
const NONE = '\u200b'

// The roll each element is on, with the play asked for next, the newest if several were.
const rolling = new WeakMap<object, Handle & { next?: object }>()

// The handle for a roll, which ends by writing its text and can be neither held nor sped up as a whole.
function handleOf(finished: Promise<unknown>, end: () => void): Handle {
  return { finished, cancel: end, finish: end, pause() {}, play() {}, playbackRate: 1 }
}

export const roll: FiredDef<RollParams> = {
  name: 'roll',
  kind: 'fired',
  defaults: { stagger: 40, ease: 'spring(482, 0.18)' },
  args: ['to'],
  reduced: 'reduce',
  // Lines the new text up with the old from the right, after any words or sign both start with. A digit rolls from
  // the old one through every one between, up when the new number is not below the old and down otherwise, and any
  // other change rolls once, a place only one of them has rolling in from nothing or away to it. Each place goes
  // from its old width to its new one as it rolls, so the text starts and ends just where it is drawn plain. The
  // smallest place starts first, `stagger` apart. Readers hear the final text through a label for the run, and when
  // the last digit lands, or the run is stopped or finished, the element holds the final text as plain text. Under
  // reduced motion it writes the final text at once, and so it does where the browser cannot run the ease, as one
  // without CSS linear() cannot run a spring. One asked for part way through another waits for the digits to land and
  // rolls on from there, the newest alone if several wait.
  play(ctx, p) {
    const el = ctx.el
    const next = String(p.to ?? attr(el, 'to') ?? '')
    const last = rolling.get(el)
    if (last && next) {
      last.next = ctx
      // Rolling to the text already there does nothing, which covers the same text again and a roll stopped here.
      return handleOf(
        last.finished.then(() => last.next == ctx && (roll.play(ctx, { ...p, to: next }) as Handle)?.finished),
        () => {
          last.cancel()
          el.textContent = next
        },
      )
    }
    if (!next || !onlyText(el)) {
      if (process.env.NODE_ENV !== 'production') {
        warn('roll needs text to roll to (to, or juice-to on the element) and an element holding only text, so it is skipped.', el)
      }
      return
    }
    const old = el.textContent!
    if (ctx.reduced || next == old) {
      el.textContent = next
      return
    }
    const way = shownNumber(next) < shownNumber(old) ? -1 : 1
    const holder = span('display:inline-block;width:max-content;white-space:pre;direction:ltr;text-align:right')
    const unlabel = label(el, next)
    el.replaceChildren(holder)
    // A text's characters, with places it lacks beside the other put in before its first digit, and the width each
    // adds, in px, whatever transform the element is under.
    const places = (text: string, other: string): [string, number][] => {
      let sum = 0
      holder.textContent = ''
      return [...text.replace(/^\D*/, '$&' + ''.padEnd(other.length - text.length, NONE))].map((char) => {
        holder.append(char)
        return [char, -sum + (sum = parseFloat(getComputedStyle(holder).width))]
      })
    }
    const before = places(old, next)
    const after = places(next, old)
    let delay = ctx.delay
    let final!: Animation
    holder.textContent = ''
    try {
      for (let i = after.length; i--; ) {
        const [was, wide] = before[i]!
        const [now, width] = after[i]!
        const from = +was || 0
        // A digit goes through those between; anything else is one step away.
        const steps = was == now ? 0 : (way * (+now - from) + 10) % 10 || 1
        let passed = ''
        for (let j = 0; j < steps; j++) {
          const char = j ? (from + way * j + 10) % 10 : was
          passed = way > 0 ? passed + char + '\n' : char + '\n' + passed
        }
        // The characters keep to the column's right edge, where the browser's own kerning leaves them. It is clipped
        // above and below only, so its baseline does not move and nothing wide is cut.
        const strip = span('position:relative', now, span(`position:absolute;right:0;${way > 0 ? 'bottom' : 'top'}:100%`, passed))
        const column = span(`display:inline-flex;justify-content:flex-end;clip-path:inset(0 -1em);width:${width}px`, strip)
        holder.prepend(column)
        const go = (node: Element, start: Keyframe) => ctx.animate([start, {}], { delay, fill: 'backwards' }, node)
        go(column, { width: `${wide}px` })
        final = go(strip, { transform: `translateY(${way * steps * 100}%)` })
        if (steps) delay += p.stagger as number
      }
    } catch (error) {
      el.textContent = next
      unlabel()
      throw error
    }
    // Writes the final text back as plain text, once: a roll that has ended is no longer the element's.
    const done = () => {
      if (rolling.get(el) == handle) {
        rolling.delete(el)
        el.textContent = next
        unlabel()
      }
    }
    const handle = handleOf(final.finished.then(done, done), done)
    rolling.set(el, handle)
    return handle
  },
}
