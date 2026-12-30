// What the text juices share: reading an input from an element's attribute, checking an element holds only
// text, reading a number out of text, a label for the run, and a run on the clock.
import { clock } from '../core/clock.js'
import { config } from '../core/config.js'
import type { Handle } from '../core/registry.js'

// The value of an input attribute such as `juice-to`, in its short form or its long one (`data-juice-to`),
// the short form winning. Null when neither is set.
export function attr(el: Element, name: string): string | null {
  const prefix = config().prefix
  return el.getAttribute(`${prefix}-${name}`) ?? el.getAttribute(`data-${prefix}-${name}`)
}

// Whether an element holds only text, which the text juices may rewrite without losing an author's markup.
export function onlyText(el: Element): boolean {
  return !el.childElementCount
}

// A span hidden from readers, with a style and what goes in it.
export function span(style: string, ...inside: (Node | string)[]): HTMLElement {
  const node = document.createElement('span')
  node.setAttribute('aria-hidden', 'true')
  node.style.cssText = style
  node.append(...inside)
  return node
}

// The number written in some text, keeping only its digits, points and minus signs: `1,250` reads as 1250.
// NaN when there is none.
export function numberIn(text: string | null): number {
  return parseFloat(String(text).replace(/[^\d.-]/g, ''))
}

// Gives an element an aria-label for a run when it has none, so a reader hears the real text while the
// visible text is in pieces. Returns the undo, which takes off only a label this added.
export function label(el: Element, text: string): () => void {
  if (el.hasAttribute('aria-label')) return () => {}
  el.setAttribute('aria-label', text)
  return () => el.removeAttribute('aria-label')
}

// A run of `ms` on the clock's scaled time, so it slows and freezes with time. Calls `frame` each frame with
// the share passed, ending on 1. Finishing calls frame(1) at once; cancelling stops where it is. Either way
// `end` is called once. Its rate does nothing, since time's rate already reaches it through the clock.
export function tick(ms: number, frame: (share: number) => void, end?: () => void): Handle {
  let settle!: () => void
  let at = 0
  let paused = false
  let live = true
  // Ends the run once, writing the last frame first when it finished.
  const over = (finished?: boolean) => {
    if (live) {
      live = false
      remove()
      if (finished) frame(1)
      end?.()
      settle()
    }
  }
  const remove = clock.add((dt) => {
    if (!paused) (at += dt) < ms ? frame(at / ms) : over(true)
  })
  return {
    finished: new Promise<void>((resolve) => (settle = resolve)),
    cancel: () => over(),
    finish: () => over(true),
    pause: () => void (paused = true),
    play: () => void (paused = false),
    playbackRate: 1,
    solo: true,
  }
}
