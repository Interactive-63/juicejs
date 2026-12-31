// Resting boxes: where an element sits with Juice JS's own movement left out, so a juice measuring an element
// it moves never chases itself. Cached until the page scrolls or resizes, or a press or key press starts a gesture.
import { PROPERTIES, written } from './writer.js'

let boxes = new WeakMap<Element, DOMRectReadOnly>()
let listening = false

// Forgets every box, so the next measure is fresh.
function forget(): void {
  boxes = new WeakMap()
}

// Starts forgetting boxes on the events that move things on the page, the first time a box is asked for. The window
// hears them before anything on the page does, so a juice measuring on the same event gets a fresh box.
function listen(): void {
  listening = true
  for (const type of ['resize', 'scroll', 'pointerdown', 'keydown']) addEventListener(type, forget, { capture: true, passive: true })
}

// Writes an element's inline translate, rotate and scale, an empty value removing one.
const put = (el: Element, values?: string[]) => values?.forEach((value, i) => (el as HTMLElement).style.setProperty(PROPERTIES[i]!, value))

// Fresh resting boxes for several elements in one layout. What the writer wrote is swapped for the author's own on
// all of them, every box is read, and all are put back before anything can paint, so an author's own transform
// still counts and an element moved inside another moved one is measured where both rest. Each box refreshes the
// cache.
export function measure(els: Element[]): DOMRectReadOnly[] {
  if (!listening) listen()
  const lifted = els.map((el) => {
    const own = written(el)
    const values = own && PROPERTIES.map((name) => (el as HTMLElement).style.getPropertyValue(name))
    put(el, own)
    return values
  })
  const out = els.map((el) => el.getBoundingClientRect())
  els.forEach((el, i) => {
    put(el, lifted[i])
    boxes.set(el, out[i]!)
  })
  return out
}

// The element's resting box, from the cache when it is fresh.
export const rect = (el: Element): DOMRectReadOnly => boxes.get(el) ?? measure([el])[0]!
