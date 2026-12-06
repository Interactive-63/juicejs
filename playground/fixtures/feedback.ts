// Puts the library, move() and the transform juices on the window, with the geometry helpers the browser
// suite measures boxes by.
import { blend, clock, config, define, play, targets, time, use } from '../../src/index.js'
import { transform } from '../../src/feedback/index.js'
import { move } from '../../src/motion/index.js'

const stage = document.querySelector<HTMLElement>('#stage')!

// A fresh box on the stage carrying the given classes.
function makeBox(classes = ''): HTMLElement {
  const el = document.createElement('div')
  el.className = `box ${classes}`
  stage.append(el)
  return el
}

// The element's box on screen, as left, top, width and height.
function boxOf(el: Element): number[] {
  const { left, top, width, height } = el.getBoundingClientRect()
  return [left, top, width, height]
}

// The box the element should have under a matrix, applied about its centre as the browser does.
function boxUnder(el: HTMLElement, matrix: DOMMatrix): number[] {
  const parent = el.offsetParent as HTMLElement
  const origin = parent.getBoundingClientRect()
  const w = el.offsetWidth / 2
  const h = el.offsetHeight / 2
  const corners = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => matrix.transformPoint(new DOMPoint(x, y)))
  const xs = corners.map((corner) => corner.x)
  const ys = corners.map((corner) => corner.y)
  return [
    origin.left + parent.clientLeft + el.offsetLeft + w + Math.min(...xs),
    origin.top + parent.clientTop + el.offsetTop + h + Math.min(...ys),
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  ]
}

// Resolves after the given number of animation frames.
function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

use(...transform)

const lib = { blend, clock, config, define, play, targets, time, use, move, transform, makeBox, boxOf, boxUnder, frames }

declare global {
  interface Window {
    juiceFeedback: typeof lib
  }
}

window.juiceFeedback = lib
document.body.dataset.ready = ''
