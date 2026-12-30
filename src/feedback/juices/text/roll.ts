// Roll: a figure rolls digit by digit to its new value, the way the number changed, the smallest place first.
import type { FiredDef, Handle } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'
import { attr, label, numberIn, onlyText } from '../../text.js'

interface RollParams {
  /** The new text, written as it should show (`1,250`). By default the element's juice-to. */
  to?: string | number
}

const DIGIT = /\d/

// The roll each element is on, with the play asked for next, the newest if several were.
const rolling = new WeakMap<object, Handle & { next?: object }>()

// The answer to a pause that needs none.
function noop(): void {}

// The handle for a roll, which ends by writing its text and can be neither held nor sped up as a whole.
function handleOf(finished: Promise<unknown>, end: () => void): Handle {
  return { finished, cancel: end, finish: end, pause: noop, play: noop, playbackRate: 1 }
}

// A column for one changing digit: an inline block clipped to its own box, so the line's baseline does not
// move, holding the new digit in flow with the digits on the way to it stacked above (rolling up) or below
// (rolling down). Returns the column and the strip that moves.
function column(digit: string, passed: string, up: boolean): [HTMLElement, HTMLElement] {
  const outer = document.createElement('span')
  const strip = document.createElement('span')
  const stack = document.createElement('span')
  outer.setAttribute('aria-hidden', 'true')
  outer.style.cssText = 'display:inline-block;clip-path:inset(0)'
  strip.style.cssText = 'display:inline-block;position:relative'
  stack.style.cssText = `position:absolute;left:0;${up ? 'bottom' : 'top'}:100%;white-space:pre`
  stack.textContent = passed
  strip.append(digit, stack)
  outer.append(strip)
  return [outer, strip]
}

export const roll: FiredDef<RollParams> = {
  name: 'roll',
  kind: 'fired',
  defaults: { stagger: 40, ease: 'spring(482, 0.18)' },
  args: ['to'],
  motion: 'reduce',
  // Lines the new text up with the old from the right. Each digit that changes rolls from the old digit
  // through every one between, up when the new number is not below the old and down otherwise, a place with
  // no old digit rolling from 0; any other change swaps at once. The smallest place starts first, `stagger`
  // apart. Readers hear the final text through a label for the run, and when the last digit lands, or the
  // run is stopped or finished, the element holds the final text as plain text. Under reduced motion it
  // writes the final text at once. One asked for part way through another waits for the digits to land and rolls
  // on from there, the newest alone if several wait.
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
    const old = el.textContent ?? ''
    const up = !(numberIn(next) < numberIn(old))
    const nodes: (Node | string)[] = []
    const strips: [HTMLElement, number][] = []
    for (let i = next.length; i--; ) {
      const digit = next[i]!
      const was = old[old.length - next.length + i]
      const from = was == null ? 0 : +was
      const steps = DIGIT.test(digit) && (was == null || DIGIT.test(was)) ? ((up ? +digit - from : from - +digit) + 10) % 10 : 0
      if (!steps || ctx.reduced) {
        nodes.unshift(digit)
        continue
      }
      const passed: number[] = []
      for (let j = 0; j < steps; j++) passed.push((up ? from + j : +digit + j + 1) % 10)
      const [outer, strip] = column(digit, passed.join('\n'), up)
      nodes.unshift(outer)
      strips.push([strip, up ? steps : -steps])
    }
    if (!strips[0]) {
      el.textContent = next
      return
    }
    const unlabel = label(el, next)
    el.replaceChildren(...nodes)
    // Writes the final text back as plain text, once: a roll that has ended is no longer the element's.
    const done = () => {
      if (rolling.get(el) == handle) {
        rolling.delete(el)
        el.textContent = next
        unlabel()
      }
    }
    const animations = strips.map(([strip, lines], order) =>
      ctx.animate([{ transform: `translateY(${lines * 100}%)` }, {}], { delay: ctx.delay + order * (p.stagger as number), fill: 'backwards' }, strip),
    )
    const handle = handleOf(animations.at(-1)!.finished.then(done, done), done)
    rolling.set(el, handle)
    return handle
  },
}
