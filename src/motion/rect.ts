// Resting boxes: where an element sits with Juice JS's own movement left out, so a juice measuring an element
// it moves never chases itself. Cached until the page scrolls or resizes, or a press or key press starts a gesture.
import { written } from './writer.js'

// The inline properties the element writer owns.
const MOVED = ['translate', 'rotate', 'scale']

let boxes = new WeakMap<Element, DOMRectReadOnly>()
let listening = false

// Forgets every box, so the next measure is fresh.
function forget(): void {
  boxes = new WeakMap()
}

// Starts forgetting boxes on the events that move things on the page, the first time a box is asked for.
function listen(): void {
  listening = true
  addEventListener('resize', forget)
  for (const type of ['scroll', 'pointerdown', 'keydown']) document.addEventListener(type, forget, { capture: true, passive: true })
}

// Fresh resting boxes for several elements in one layout. The writer's properties are lifted from all of them,
// every box is read, and all are put back before anything can paint, so an author's own transform still counts
// and an element moved inside another moved one is measured where both rest. Each box refreshes the cache.
export function measure(els: Element[]): DOMRectReadOnly[] {
  if (!listening) listen()
  const lifted = els.map((el) => {
    const style = (el as HTMLElement).style
    const values = style && written(el) ? MOVED.map((name) => [name, style.getPropertyValue(name)] as const).filter(([, value]) => value) : []
    values.forEach(([name]) => style.removeProperty(name))
    return values
  })
  const out = els.map((el) => el.getBoundingClientRect())
  els.forEach((el, i) => {
    lifted[i]!.forEach(([name, value]) => (el as HTMLElement).style.setProperty(name, value))
    boxes.set(el, out[i]!)
  })
  return out
}

// The element's resting box, from the cache when it is fresh.
export const rect = (el: Element): DOMRectReadOnly => boxes.get(el) ?? measure([el])[0]!
