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

// The element's box as the author placed it. The writer's properties are lifted for the measure and put back
// before anything can paint, so an author's own transform still counts.
export function rect(el: Element): DOMRectReadOnly {
  if (!listening) listen()
  let box = boxes.get(el)
  if (!box) {
    const style = (el as HTMLElement).style
    const lifted = style && written(el) ? MOVED.map((name) => [name, style.getPropertyValue(name)] as const).filter(([, value]) => value) : []
    lifted.forEach(([name]) => style.removeProperty(name))
    box = el.getBoundingClientRect()
    lifted.forEach(([name, value]) => style.setProperty(name, value))
    boxes.set(el, box)
  }
  return box
}
