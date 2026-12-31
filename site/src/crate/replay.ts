// Plays a juice so that pressing again part way never cuts it short. Ending the last play and starting over shows as a
// snap on something this big, so here the last one runs home faster underneath the new one.
import type { BlendSpec, Run } from '../../../src/index.js'
import * as J from './juice'

// How much faster a play goes home once another has started.
const HURRY = 2
const plays = new WeakMap<Element, Set<Run>>()
// What is still playing on an element.
const on = (el: Element) => plays.get(el) ?? plays.set(el, new Set()).get(el)
// Sends a play home faster.
export const hurry = (run: Run) => (run.playbackRate = HURRY)

// Plays a juice over whatever is still playing on the element, which hurries home.
export function play(what: string | BlendSpec, el: Element, options?: object): Run {
  on(el).forEach(hurry)
  const run = J.play(what, el, { ...options, interrupt: 'stack' })
  on(el).add(run)
  run.finished.then(() => on(el).delete(run))
  return run
}
