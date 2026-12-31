// Motion in Chromium, Firefox and WebKit: the writer on real elements, warnings, removal mid-move, rest on
// the real clock, the first frame after a click, and the clock holding still with animations in a freeze.
import { expect, test, type Page } from '@playwright/test'
import { openPage } from '../helpers/browser.js'

const BOX_TOLERANCE_PX = 0.05
const FREEZE_TOLERANCE_MS = 0.001
const CONTINUITY_TOLERANCE_PX = 1e-6

// Opens the fixture page once the library is on the window.
async function open(page: Page): Promise<void> {
  await openPage(page, '/fixtures/motion.html')
}

test('on the manual clock, a moved element composes with its authored transform and leaves nothing behind', async ({ page }, testInfo) => {
  await open(page)
  const result = await page.evaluate(() => {
    const { move, config, clock } = window.juice
    config({ clock: 'manual' })
    const el = document.createElement('div')
    el.className = 'box authored-transform'
    document.querySelector('#stage')!.append(el)

    // The element's box on screen, as left, top, width and height.
    const box = () => {
      const { left, top, width, height } = el.getBoundingClientRect()
      return [left, top, width, height]
    }
    // The box the element should have under a matrix applied about its centre.
    const under = (matrix: DOMMatrix) => {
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

    const authored = box()
    const authoredExpected = under(new DOMMatrix().rotate(10))
    const mover = move(el).to({ x: 120, y: -30, rotate: 25, scale: 1.3, scaleY: 0.8 })
    for (let i = 0; i < 8; i++) clock.step(1000 / 60)
    const v = mover.value
    const partWay = box()
    const partWayExpected = under(
      new DOMMatrix().translate(v.x, v.y).rotate(v.rotate).scale(v.scale * v.scaleX, v.scale * v.scaleY).rotate(10),
    )

    mover.to({ x: 0, y: 0, rotate: 0, scale: 1, scaleY: 1 })
    for (let i = 0; i < 1000 && clock.running; i++) clock.step(1000 / 60)
    const atRest = box()
    const declarationsAtRest = el.style.length
    mover.stop()
    return {
      authored,
      authoredExpected,
      partWay,
      partWayExpected,
      travelledX: v.x,
      atRest,
      declarationsAtRest,
      afterStop: box(),
      declarationsAfterStop: el.style.length,
      styleAttribute: el.getAttribute('style'),
      running: clock.running,
    }
  })
  await testInfo.attach('measurements', { body: JSON.stringify(result), contentType: 'application/json' })

  const near = (actual: number[], expected: number[]) =>
    actual.forEach((value, i) => expect(Math.abs(value - expected[i]!)).toBeLessThanOrEqual(BOX_TOLERANCE_PX))
  near(result.authored, result.authoredExpected)
  expect(result.travelledX).toBeGreaterThan(0)
  expect(result.travelledX).toBeLessThan(120)
  near(result.partWay, result.partWayExpected)
  near(result.atRest, result.authored)
  expect(result.declarationsAtRest).toBe(0)
  near(result.afterStop, result.authored)
  expect(result.declarationsAfterStop).toBe(0)
  expect(result.styleAttribute).toBeNull()
  expect(result.running).toBe(false)
})

test('an element authored with the translate property gives exactly one console warning', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => {
    if (message.type() == 'warning' && message.text().includes('[juicejs]')) warnings.push(message.text())
  })
  await open(page)
  await page.evaluate(() => {
    const { move, config, clock } = window.juice
    config({ clock: 'manual' })
    const el = document.createElement('div')
    el.className = 'box authored-translate'
    document.querySelector('#stage')!.append(el)
    move(el).to({ x: 10 })
    clock.step(16)
    move(el).to({ x: 20 })
    clock.step(16)
    move(el).stop()
    move(el).to({ x: 5 })
    clock.step(16)
    move(el).stop()
  })
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toContain('translate')
})

test('an element removed mid-move raises no page error, and the clock stops within two frames', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await open(page)
  const running = await page.evaluate(async () => {
    const { move, clock } = window.juice
    const frames = (count: number) =>
      new Promise<void>((resolve) => {
        const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
        tick()
      })
    const el = document.createElement('div')
    el.className = 'box'
    document.querySelector('#stage')!.append(el)
    move(el).to({ x: 300, rotate: 45 })
    await frames(3)
    const movingBefore = clock.running
    el.remove()
    await frames(2)
    return { movingBefore, after: clock.running }
  })
  expect(errors).toEqual([])
  expect(running.movingBefore).toBe(true)
  expect(running.after).toBe(false)
})

test('after a move settles on the real clock, the clock is not running', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { move, clock } = window.juice
    const el = document.createElement('div')
    el.className = 'box'
    document.querySelector('#stage')!.append(el)
    const mover = move(el).to({ x: 40 })
    const moving = clock.running
    await mover.settled
    const atSettle = clock.running
    await new Promise(requestAnimationFrame)
    return { moving, atSettle, afterFrame: clock.running, x: mover.value.x, written: el.style.translate }
  })
  expect(result.moving).toBe(true)
  expect(result.atSettle).toBe(false)
  expect(result.afterFrame).toBe(false)
  expect(result.x).toBe(40)
  expect(result.written).toMatch(/^40px/)
})

// The first frame was to be measured from the animation timeline, but Firefox at times reports the
// timeline at the next frame's own time, giving 0. The fallback is a first gap of 0 in every engine.
test('the first frame after a click advances by 0, and the next by more than 0 and at most 50 ms', async ({ page }, testInfo) => {
  await open(page)
  await page.evaluate(() => {
    const { clock } = window.juice
    const record = window as unknown as { gaps: number[]; runningAtClick?: boolean }
    record.gaps = []
    document.querySelector('#start')!.addEventListener(
      'click',
      () => {
        record.runningAtClick = clock.running
        const remove = clock.add((dt) => {
          if (record.gaps.push(dt) == 2) remove()
        })
      },
      { once: true },
    )
  })
  await page.click('#start')
  await page.waitForFunction(() => (window as unknown as { gaps: number[] }).gaps.length == 2)
  const { gaps, runningAtClick } = await page.evaluate(() => {
    const record = window as unknown as { gaps: number[]; runningAtClick: boolean }
    return { gaps: record.gaps, runningAtClick: record.runningAtClick }
  })
  await testInfo.attach('gaps', { body: JSON.stringify({ gaps }), contentType: 'application/json' })
  expect(runningAtClick).toBe(false)
  expect(gaps[0]).toBe(0)
  expect(gaps[1]).toBeGreaterThan(0)
  expect(gaps[1]).toBeLessThanOrEqual(50)
})

test('freeze: animations at rate 0 and time.scale(0) hold together, and the mover carries on without a jump', async ({ page }, testInfo) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { move, clock, time, solveSpring } = window.juice
    const FREEZE_COUNT = 200
    const TARGET = 600
    const SPEC = { response: 2000, bounce: 0 }
    const stage = document.querySelector('#stage')!
    const frames = (count: number) =>
      new Promise<void>((resolve) => {
        const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
        tick()
      })

    const dots = Array.from({ length: FREEZE_COUNT }, () => {
      const dot = document.createElement('div')
      dot.className = 'dot'
      stage.append(dot)
      return dot
    })
    const animations = dots.map((dot) =>
      dot.animate({ transform: ['translateX(0px)', 'translateX(100px)'] }, { duration: 20000, composite: 'add' }),
    )
    await Promise.all(animations.map((animation) => animation.ready))
    await frames(1)

    const el = document.createElement('div')
    el.className = 'box'
    stage.append(el)
    const mover = move(el, SPEC).to({ x: TARGET })
    const log: number[][] = []
    const stopLog = clock.add((dt) => log.push([dt, mover.value.x, mover.velocity.x]), 'write')
    await frames(3)

    for (const animation of animations) animation.playbackRate = 0
    time.scale(0)
    const heldTimes = animations.map((animation) => Number(animation.currentTime))
    const heldValue = mover.value.x
    const heldVelocity = mover.velocity.x
    const holdStart = log.length
    await frames(2)
    const timeDrift = Math.max(...animations.map((animation, i) => Math.abs(Number(animation.currentTime) - heldTimes[i]!)))
    const hold = log.slice(holdStart)

    for (const animation of animations) animation.playbackRate = 1
    time.scale(1)
    const resumeStart = log.length
    await frames(2)
    const next = log.slice(resumeStart).find(([dt]) => dt! > 0)!
    const expected = TARGET + solveSpring(SPEC, heldValue - TARGET, heldVelocity, next[0]! / 1000).x

    stopLog()
    mover.stop()
    for (const animation of animations) animation.cancel()
    for (const dot of dots) dot.remove()
    return {
      timeDrift,
      holdFrames: hold.length,
      holdDts: hold.map(([dt]) => dt),
      valueDrift: Math.max(...hold.map(([, x]) => Math.abs(x! - heldValue))),
      heldValue,
      heldVelocity,
      nextDt: next[0]!,
      nextValue: next[1]!,
      expected,
      continuityError: Math.abs(next[1]! - expected),
    }
  })
  await testInfo.attach('freeze', { body: JSON.stringify(result), contentType: 'application/json' })
  expect(result.timeDrift).toBeLessThanOrEqual(FREEZE_TOLERANCE_MS)
  expect(result.holdFrames).toBeGreaterThanOrEqual(1)
  expect(result.holdDts.every((dt) => dt == 0)).toBe(true)
  expect(result.valueDrift).toBe(0)
  expect(result.heldVelocity).toBeGreaterThan(0)
  expect(result.nextValue).toBeGreaterThan(result.heldValue)
  expect(result.continuityError).toBeLessThanOrEqual(CONTINUITY_TOLERANCE_PX)
})
