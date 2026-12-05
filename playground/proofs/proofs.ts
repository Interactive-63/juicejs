// The engine proofs: each runs one browser behaviour the library depends on and returns what it
// measured beside what it expected. The page shows the results; the browser suite asserts on them.
import { bakeSpring } from '../../src/feedback/bake/spring.js'
import { solveSpring } from '../../src/motion/solve.js'
import type { SpringSpec } from '../../src/core/spring-input.js'
import { springAt } from '../../src/motion/spring.js'

export interface Check {
  label: string
  actual: number
  expected: number
  tolerance: number
}

export type ProofName = 'writer' | 'stacking' | 'baked' | 'freeze' | 'reverse' | 'timer'
export type Proofs = Record<ProofName, () => Promise<Check[]>>

declare global {
  interface Window {
    juiceProofs: Proofs
  }
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

const BOX_TOLERANCE_PX = 0.05
const HELD_DURATION_MS = 1000

const SLIDE_TO_CONFIRM: SpringSpec = { response: 376, bounce: 0.22 }
const BAKED_TRAVEL_PX = 240
const BAKED_TOLERANCE_PX = 0.5
const BAKED_READ_POINTS = [0.1, 0.3, 0.6]

const FREEZE_COUNT = 200
const FREEZE_HOLD_FRAMES = 2
const FREEZE_DURATION_MS = 20000
const FREEZE_TOLERANCE_MS = 0.001

const REVERSE_TRAVEL_PX = 200
const REVERSE_POINT = 0.4

const TIMER_DURATION_MS = 200
const TIMER_LONG_DURATION_MS = 20000
const TIMER_EARLY_TOLERANCE_MS = 2
const TIMER_RATE = 2
const TIMER_RATE_FRAMES = 10
const TIMER_RATE_TOLERANCE = 0.1

const SIDE_TRAVEL_PX = 200
const SIDE_REST_DISTANCE_PX = 0.01
const SIDE_REST_SPEED = 0.1

const stage = document.querySelector<HTMLElement>('#stage')!

// A fresh box on the stage carrying the author's class.
function makeBox(authored = ''): HTMLElement {
  const el = document.createElement('div')
  el.className = `box ${authored}`
  stage.append(el)
  return el
}

// The element's box on screen. The computed transform leaves out the separate translate, rotate
// and scale properties, so the box is the only place their sum with transform shows.
function boxOf(el: Element): Box {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { left, top, width, height }
}

// The box the element should have under a matrix, applied about its centre as the browser does.
function boxUnder(el: HTMLElement, matrix: DOMMatrix): Box {
  const parent = el.offsetParent as HTMLElement
  const origin = parent.getBoundingClientRect()
  const halfWidth = el.offsetWidth / 2
  const halfHeight = el.offsetHeight / 2
  const corners = [
    [-halfWidth, -halfHeight],
    [halfWidth, -halfHeight],
    [halfWidth, halfHeight],
    [-halfWidth, halfHeight],
  ].map(([x, y]) => matrix.transformPoint(new DOMPoint(x, y)))
  const xs = corners.map((corner) => corner.x)
  const ys = corners.map((corner) => corner.y)
  return {
    left: origin.left + parent.clientLeft + el.offsetLeft + halfWidth + Math.min(...xs),
    top: origin.top + parent.clientTop + el.offsetTop + halfHeight + Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  }
}

// One check per side of a box.
function compareBoxes(label: string, actual: Box, expected: Box): Check[] {
  return (['left', 'top', 'width', 'height'] as const).map((side) => ({
    label: `${label}: ${side}`,
    actual: actual[side],
    expected: expected[side],
    tolerance: BOX_TOLERANCE_PX,
  }))
}

// A yes or no check.
function flag(label: string, condition: boolean): Check {
  return { label, actual: condition ? 1 : 0, expected: 1, tolerance: 0 }
}

// Resolves after the given number of animation frames.
function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// An additive transform animation paused at a fixed time, so a reading never depends on timing.
function hold(el: Element, from: string, to: string, at: number): Animation {
  const animation = el.animate(
    { transform: [from, to] },
    { duration: HELD_DURATION_MS, composite: 'add', easing: 'linear' },
  )
  animation.pause()
  animation.currentTime = at
  return animation
}

// The current time of an animation as a number.
function timeOf(animation: Animation): number {
  return Number(animation.currentTime)
}

// Proof 1: inline translate, rotate and scale compose with additive transform animations on an
// element with its own transform, and leave nothing behind.
async function writer(): Promise<Check[]> {
  const checks: Check[] = []
  const el = makeBox('authored-transform')
  const authored = boxOf(el)
  checks.push(...compareBoxes('authored box', authored, boxUnder(el, new DOMMatrix().rotate(10))))

  const slide = hold(el, 'translateX(0px)', 'translateX(100px)', 400)
  const grow = hold(el, 'scale(1)', 'scale(2)', 500)
  el.style.translate = '30px 20px'
  el.style.rotate = '15deg'
  el.style.scale = '1.2'
  const composed = new DOMMatrix().translate(30, 20).rotate(15).scale(1.2).rotate(10).translate(40, 0).scale(1.5)
  checks.push(...compareBoxes('written properties under two additive animations', boxOf(el), boxUnder(el, composed)))

  el.style.removeProperty('translate')
  el.style.removeProperty('rotate')
  el.style.removeProperty('scale')
  slide.cancel()
  grow.cancel()
  checks.push(...compareBoxes('back to the authored box', boxOf(el), authored))
  checks.push({ label: 'inline declarations left', actual: el.style.length, expected: 0, tolerance: 0 })
  el.remove()

  // The documented limit: an author's own translate property is replaced while the writer holds it.
  const limited = makeBox('authored-translate')
  const before = boxOf(limited)
  limited.style.translate = '30px 20px'
  const overridden = boxUnder(limited, new DOMMatrix().translate(30, 20))
  checks.push(...compareBoxes('authored translate is overridden while written', boxOf(limited), overridden))
  limited.style.removeProperty('translate')
  checks.push(...compareBoxes('authored translate returns', boxOf(limited), before))
  limited.remove()
  return checks
}

// Proof 3: additive transform animations stack on an authored transform, including one that joins later.
async function stacking(): Promise<Check[]> {
  const checks: Check[] = []
  const el = makeBox('authored-transform')
  const authored = boxOf(el)

  const slide = hold(el, 'translateX(0px)', 'translateX(100px)', 400)
  const grow = hold(el, 'scale(1)', 'scale(2)', 500)
  const two = new DOMMatrix().rotate(10).translate(40, 0).scale(1.5)
  checks.push(...compareBoxes('two stacked', boxOf(el), boxUnder(el, two)))

  const spin = hold(el, 'rotate(0deg)', 'rotate(90deg)', 500)
  checks.push(...compareBoxes('a third joining', boxOf(el), boxUnder(el, two.rotate(45))))

  slide.cancel()
  grow.cancel()
  spin.cancel()
  checks.push(...compareBoxes('back to the authored box', boxOf(el), authored))
  checks.push({ label: 'inline declarations left', actual: el.style.length, expected: 0, tolerance: 0 })
  el.remove()
  return checks
}

// Proof 4: the browser accepts a spring baked to linear() and follows the closed form with it.
async function baked(): Promise<Check[]> {
  const checks: Check[] = []
  const el = makeBox()
  const start = boxOf(el)
  const { easing, duration } = bakeSpring(SLIDE_TO_CONFIRM)

  let animation: Animation | undefined
  try {
    animation = el.animate(
      { transform: ['translateX(0px)', `translateX(${BAKED_TRAVEL_PX}px)`] },
      { duration, easing, composite: 'add' },
    )
  } catch {
    // An engine without linear() rejects the easing, which the check below records.
  }
  checks.push(flag('animate() accepts the baked easing', animation !== undefined))

  if (animation) {
    animation.pause()
    for (const point of BAKED_READ_POINTS) {
      animation.currentTime = duration * point
      checks.push({
        label: `position at ${point * 100}% of the settle time`,
        actual: boxOf(el).left - start.left,
        expected: springAt(SLIDE_TO_CONFIRM, duration * point, 0, BAKED_TRAVEL_PX),
        tolerance: BAKED_TOLERANCE_PX,
      })
    }
    animation.cancel()
  }
  el.remove()
  return checks
}

// Proof 5: playback rate 0 holds every animation exactly, and they agree again once restored.
async function freeze(): Promise<Check[]> {
  const dots = Array.from({ length: FREEZE_COUNT }, () => {
    const dot = document.createElement('div')
    dot.className = 'dot'
    stage.append(dot)
    return dot
  })
  const animations = dots.map((dot) =>
    dot.animate(
      { transform: ['translateX(0px)', 'translateX(100px)'] },
      { duration: FREEZE_DURATION_MS, composite: 'add' },
    ),
  )
  await Promise.all(animations.map((animation) => animation.ready))
  await frames(1)

  for (const animation of animations) animation.playbackRate = 0
  const held = animations.map(timeOf)
  await frames(FREEZE_HOLD_FRAMES)
  const drift = Math.max(...animations.map((animation, i) => Math.abs(timeOf(animation) - (held[i] as number))))

  for (const animation of animations) animation.playbackRate = 1
  await frames(FREEZE_HOLD_FRAMES)
  const resumed = animations.map(timeOf)

  for (const animation of animations) animation.cancel()
  for (const dot of dots) dot.remove()
  return [
    { label: 'largest drift during the hold, ms', actual: drift, expected: 0, tolerance: FREEZE_TOLERANCE_MS },
    {
      label: 'spread between animations after the hold, ms',
      actual: Math.max(...resumed) - Math.min(...resumed),
      expected: 0,
      tolerance: FREEZE_TOLERANCE_MS,
    },
    flag('every animation moved on after the hold', Math.min(...resumed) > Math.max(...held)),
  ]
}

// Proof 6: reverse() on a filled animation carries on from where it was and ends at the authored state.
async function reverse(): Promise<Check[]> {
  const checks: Check[] = []
  const el = makeBox('authored-transform')
  const authored = boxOf(el)
  const animation = el.animate(
    { transform: ['translateX(0px)', `translateX(${REVERSE_TRAVEL_PX}px)`] },
    { duration: HELD_DURATION_MS, composite: 'add', easing: 'linear', fill: 'forwards' },
  )
  animation.pause()
  animation.currentTime = HELD_DURATION_MS * REVERSE_POINT
  const midpoint = new DOMMatrix().rotate(10).translate(REVERSE_TRAVEL_PX * REVERSE_POINT, 0)
  const before = boxOf(el)
  checks.push(...compareBoxes('box at the midpoint', before, boxUnder(el, midpoint)))

  animation.reverse()
  checks.push(...compareBoxes('box straight after reverse()', boxOf(el), before))
  await animation.ready
  checks.push({ label: 'playback rate', actual: animation.playbackRate, expected: -1, tolerance: 0 })
  await frames(2)
  checks.push(flag('time runs back towards the start', timeOf(animation) < HELD_DURATION_MS * REVERSE_POINT))

  animation.finish()
  await animation.finished
  checks.push(...compareBoxes('authored box once finished', boxOf(el), authored))
  animation.cancel()
  checks.push({ label: 'inline declarations left', actual: el.style.length, expected: 0, tolerance: 0 })
  el.remove()
  return checks
}

// An animation with no target, used as a timer.
function makeTimer(duration: number): Animation {
  return new Animation(new KeyframeEffect(null, null, { duration }))
}

// Proof 7: a targetless animation finishes on time and obeys playback rate, pause() and cancel().
async function timer(): Promise<Check[]> {
  const checks: Check[] = []

  const short = makeTimer(TIMER_DURATION_MS)
  short.play()
  await short.finished
  const elapsed = Number(document.timeline.currentTime) - Number(short.startTime)
  checks.push(flag('finished resolves', short.playState === 'finished'))
  checks.push({
    label: 'timeline time elapsed before finishing, ms, capped at the duration',
    actual: Math.min(elapsed, TIMER_DURATION_MS),
    expected: TIMER_DURATION_MS,
    tolerance: TIMER_EARLY_TOLERANCE_MS,
  })

  const long = makeTimer(TIMER_LONG_DURATION_MS)
  long.play()
  await long.ready
  long.playbackRate = TIMER_RATE
  await frames(1)
  const timerStart = timeOf(long)
  const timelineStart = Number(document.timeline.currentTime)
  await frames(TIMER_RATE_FRAMES)
  checks.push({
    label: 'timer time per timeline time at the set rate',
    actual: (timeOf(long) - timerStart) / (Number(document.timeline.currentTime) - timelineStart),
    expected: TIMER_RATE,
    tolerance: TIMER_RATE_TOLERANCE,
  })

  long.pause()
  await long.ready
  const paused = timeOf(long)
  await frames(2)
  checks.push({ label: 'movement while paused, ms', actual: timeOf(long) - paused, expected: 0, tolerance: 0 })
  checks.push(flag('play state is paused', long.playState === 'paused'))

  let aborted = false
  long.finished.catch((error: unknown) => {
    aborted = error instanceof DOMException && error.name === 'AbortError'
  })
  long.cancel()
  await frames(1)
  checks.push(flag('play state is idle after cancel()', long.playState === 'idle'))
  checks.push(flag('current time is cleared after cancel()', long.currentTime === null))
  checks.push(flag('finished rejects with AbortError on cancel()', aborted))
  return checks
}

const proofs: Proofs = { writer, stacking, baked, freeze, reverse, timer }
window.juiceProofs = proofs

// Runs one proof and writes its checks into its section. Returns whether every check passed.
async function show(section: HTMLElement): Promise<boolean> {
  const list = section.querySelector('ul')!
  list.replaceChildren()
  let passed = true
  try {
    for (const check of await proofs[section.dataset.proof as ProofName]()) {
      const ok = Math.abs(check.actual - check.expected) <= check.tolerance
      const item = document.createElement('li')
      item.textContent = `${ok ? 'Pass' : 'Fail'}: ${check.label}. Measured ${+check.actual.toFixed(4)}, expected ${+check.expected.toFixed(4)}.`
      item.className = ok ? 'pass' : 'fail'
      list.append(item)
      passed &&= ok
    }
  } catch (error) {
    const item = document.createElement('li')
    item.textContent = `Fail: the proof threw. ${String(error)}`
    item.className = 'fail'
    list.append(item)
    passed = false
  }
  section.dataset.state = passed ? 'pass' : 'fail'
  return passed
}

const sections = [...document.querySelectorAll<HTMLElement>('[data-proof]')]
for (const section of sections) {
  section.querySelector('button')!.addEventListener('click', () => void show(section))
}

document.querySelector('#run-all')!.addEventListener('click', async () => {
  let passed = 0
  for (const section of sections) passed += (await show(section)) ? 1 : 0
  document.querySelector('#summary')!.textContent = `${passed} of ${sections.length} passed.`
})

// The side-by-side: a browser-run animation with the baked easing above a spring stepped each frame
// from the solver. The per-frame write here is a stand-in for the element writer.
const bakedMover = document.querySelector<HTMLElement>('.baked')!
const steppedMover = document.querySelector<HTMLElement>('.stepped')!
const responseInput = document.querySelector<HTMLInputElement>('#side-response')!
const bounceInput = document.querySelector<HTMLInputElement>('#side-bounce')!
let stopSideBySide: (() => void) | undefined

// Restarts both movers from the left with the spring in the inputs.
function runSideBySide(): void {
  stopSideBySide?.()
  const spec: SpringSpec = { response: Number(responseInput.value), bounce: Number(bounceInput.value) }
  const { easing, duration } = bakeSpring(spec)
  const animation = bakedMover.animate(
    { transform: ['translateX(0px)', `translateX(${SIDE_TRAVEL_PX}px)`] },
    { duration, easing, composite: 'add', fill: 'forwards' },
  )

  // The first frame carries no motion, matching a browser-run animation, whose start time is its first frame.
  let state = { x: -SIDE_TRAVEL_PX, v: 0 }
  let last: number | undefined
  let frame = requestAnimationFrame(function step(now) {
    if (last !== undefined) state = solveSpring(spec, state.x, state.v, (now - last) / 1000)
    last = now
    const atRest = Math.abs(state.x) < SIDE_REST_DISTANCE_PX && Math.abs(state.v) < SIDE_REST_SPEED
    steppedMover.style.translate = `${atRest ? SIDE_TRAVEL_PX : SIDE_TRAVEL_PX + state.x}px`
    if (!atRest) frame = requestAnimationFrame(step)
  })

  stopSideBySide = () => {
    animation.cancel()
    cancelAnimationFrame(frame)
    steppedMover.style.removeProperty('translate')
  }
}

document.querySelector('#side-run')!.addEventListener('click', runSideBySide)
