// Puts the library, move() and every fired juice built so far on the window, with helpers that make boxes,
// SVG shapes, a screen and markers, and read computed styles, for the appearance, screen and time tests.
import { blend, clock, config, define, play, targets, time, use } from '../../src/index.js'
import { appearance, screen, timing, transform } from '../../src/feedback/index.js'
import { move } from '../../src/motion/index.js'

const stage = document.querySelector<HTMLElement>('#stage')!

// A fresh box on the stage carrying the given classes.
function makeBox(classes = ''): HTMLElement {
  const el = document.createElement('div')
  el.className = `box ${classes}`
  stage.append(el)
  return el
}

// An SVG on the stage holding the given shapes, round-capped like the feel reference's tick; returns the first.
function makeShape(markup: string): SVGGeometryElement {
  const holder = document.createElement('div')
  holder.innerHTML = `<svg viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#2b0f2a" stroke-width="2.6" stroke-linecap="round">${markup}</svg>`
  stage.append(holder)
  return holder.querySelector('svg')!.firstElementChild as SVGGeometryElement
}

// An element marked as the screen, filling the viewport, on the body beside the stage.
function makeScreen(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'screen'
  el.dataset.juiceChannel = 'screen'
  document.body.append(el)
  return el
}

// A 2 px marker inside an element, centred on the given point of the viewport.
function makeMarker(parent: HTMLElement, x: number, y: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'marker'
  el.style.cssText = `left:${x - 1}px;top:${y - 1}px`
  parent.append(el)
  return el
}

// The computed values of the given properties.
function styleOf(el: Element, names: string[]): Record<string, string> {
  const style = getComputedStyle(el)
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]))
}

// The centre of an element's box on screen.
function centreOf(el: Element): number[] {
  const { left, top, width, height } = el.getBoundingClientRect()
  return [left + width / 2, top + height / 2]
}

// Pauses each animation at the given time, so the state there can be read.
function seek(animations: Animation[], ms: number): void {
  for (const animation of animations) {
    animation.pause()
    animation.currentTime = ms
  }
}

// Resolves after the given number of animation frames.
function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// Resolves once the predicate holds, checking each frame, or after the given number of frames.
async function until(predicate: () => boolean, limit = 120): Promise<boolean> {
  for (let i = 0; i < limit && !predicate(); i++) await frames(1)
  return predicate()
}

use(...transform, ...appearance, ...screen, ...timing)

const lib = {
  blend,
  clock,
  config,
  define,
  play,
  targets,
  time,
  use,
  move,
  makeBox,
  makeShape,
  makeScreen,
  makeMarker,
  styleOf,
  centreOf,
  seek,
  frames,
  until,
}

declare global {
  interface Window {
    juiceLook: typeof lib
  }
}

window.juiceLook = lib
document.body.dataset.ready = ''
