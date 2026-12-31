// Feedback in Chromium, Firefox and WebKit: each transform juice leaving nothing behind, the transform juices
// stacking on an authored transform and on move(), spam, hold and release, cancelling, a throwing juice,
// freeze and scale on running animations, and an element removed mid-play.
import { expect, test, type Page } from '@playwright/test'
import { openPage } from '../helpers/browser.js'

const BOX_TOLERANCE_PX = 0.05
// The most runs of a short blend that can still be settling when it is played on every frame: each play doubles
// the pace of those before it, so one is home within about five.
const SETTLING_RUNS = 6
const NINE = ['shift', 'rotate', 'scale', 'pop', 'punch', 'squash', 'shake', 'wiggle', 'lift']

// Opens the fixture page once the library is on the window.
async function open(page: Page): Promise<void> {
  await openPage(page, '/fixtures/feedback.html')
}

// Asserts two boxes agree side by side within the tolerance.
function near(actual: number[], expected: number[], label: string): void {
  actual.forEach((value, i) =>
    expect.soft(Math.abs(value - expected[i]!), `${label}: side ${i}, ${value} against ${expected[i]}`).toBeLessThanOrEqual(BOX_TOLERANCE_PX),
  )
}

test('each of the nine plays to its end and leaves the authored box, no animations and no inline style', async ({ page }) => {
  await open(page)
  const results = await page.evaluate(async (names) => {
    const { play, makeBox, boxOf } = window.juiceFeedback
    const out = []
    for (const name of names) {
      const el = makeBox('authored-transform')
      const authored = boxOf(el)
      const run = play([{ type: name }], el)
      const playing = el.getAnimations().length
      run.finish()
      await run.finished
      out.push({ name, playing, left: el.getAnimations().length, style: el.getAttribute('style'), box: boxOf(el), authored })
      el.remove()
    }
    return out
  }, NINE)
  for (const result of results) {
    expect.soft(result.playing, `${result.name} plays`).toBe(1)
    expect.soft(result.left, `${result.name} leaves no animations`).toBe(0)
    expect.soft(result.style, `${result.name} leaves no inline style`).toBeNull()
    near(result.box, result.authored, `${result.name} returns to the authored box`)
  }
})

test('shift, rotate and scale held at their peaks stack on a plain box, an authored transform and a moved box', async ({ page }) => {
  await open(page)
  const results = await page.evaluate(() => {
    const { blend, config, clock, move, makeBox, boxOf, boxUnder } = window.juiceFeedback
    config({ clock: 'manual' })
    const out = []
    for (const kind of ['plain', 'authored', 'moved']) {
      const el = makeBox(kind == 'authored' ? 'authored-transform' : '')
      if (kind == 'moved') {
        move(el).to({ x: 100 })
        for (let i = 0; i < 1000 && clock.running; i++) clock.step(1000 / 60)
      }
      const stack = blend([{ type: 'shift', x: 20, y: 10 }, { type: 'rotate', angle: 15 }, { type: 'scale', amount: 0.2 }])
      stack.hold(el)
      const animations = el.getAnimations()
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = Number(animation.effect!.getComputedTiming().endTime)
      }
      const expected = new DOMMatrix()
        .translate(kind == 'moved' ? 100 : 0, 0)
        .rotate(kind == 'authored' ? 10 : 0)
        .translate(20, 10)
        .rotate(15)
        .scale(1.2)
      out.push({ kind, count: animations.length, box: boxOf(el), expected: boxUnder(el, expected) })
      stack.stop(el)
      move(el).stop()
      el.remove()
    }
    return out
  })
  for (const result of results) {
    expect.soft(result.count, `${result.kind}: three animations`).toBe(3)
    near(result.box, result.expected, result.kind)
  }
})

test('fifty plays of one blend inside a second leave a handful of runs, and nothing once they end', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { blend, makeBox, frames } = window.juiceFeedback
    const el = makeBox()
    const tap = blend([{ type: 'pop' }, { type: 'shake' }])
    let last
    for (let i = 0; i < 50; i++) {
      last = tap.play(el)
      if (i % 10 == 9) await frames(1)
    }
    const during = el.getAnimations().length
    await last!.finished
    await frames(1)
    return { during, after: el.getAnimations().length, style: el.getAttribute('style') }
  })
  expect(result.during).toBeLessThanOrEqual(2 * SETTLING_RUNS)
  expect(result.after).toBe(0)
  expect(result.style).toBeNull()
})

test('a second play part way through never snaps: the box goes on from where it was, where restart jumps', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { blend, makeBox, boxOf, frames } = window.juiceFeedback
    // How far the box moves in the moment a juice is played again, a few frames into its first play.
    const jump = async (type: string, interrupt?: 'restart') => {
      const el = makeBox()
      const tap = blend([{ type, duration: 600, attack: 60 }], { interrupt })
      tap.play(el)
      await frames(6)
      const before = boxOf(el)
      tap.play(el)
      const after = boxOf(el)
      tap.stop(el)
      el.remove()
      return Math.max(...before.map((side, i) => Math.abs(side - after[i]!)))
    }
    const settled: [string, number][] = []
    for (const type of ['shift', 'rotate', 'scale', 'pop', 'punch', 'squash', 'shake', 'wiggle', 'lift']) settled.push([type, await jump(type)])
    return { settled, cut: await jump('pop', 'restart') }
  })
  for (const [type, jump] of result.settled) expect.soft(jump, type).toBeLessThanOrEqual(BOX_TOLERANCE_PX)
  expect(result.cut).toBeGreaterThan(1)
})

test('hold then release returns to the authored box with nothing left; a release during the rise turns round', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { blend, makeBox, boxOf, frames } = window.juiceFeedback
    // Waits until the element has no animations, a frame at a time, up to a limit.
    const cleared = async (el: Element) => {
      for (let i = 0; i < 120 && el.getAnimations().length; i++) await frames(1)
      return el.getAnimations().length
    }
    const hover = blend([{ type: 'shift', x: 30 }, { type: 'scale', amount: 0.2 }])

    const el = makeBox('authored-transform')
    const authored = boxOf(el)
    const run = hover.hold(el)
    run.finish()
    await run.finished
    const held = boxOf(el)
    const heldCount = el.getAnimations().length
    hover.release(el)
    const leftAfterRelease = await cleared(el)
    const released = boxOf(el)

    const rising = makeBox('authored-transform')
    hover.hold(rising)
    const animations = rising.getAnimations()
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = 150
    }
    const before = boxOf(rising)
    hover.release(rising)
    const straightAfter = boxOf(rising)
    await animations[0]!.ready
    await frames(2)
    const rates = animations.map((animation) => animation.playbackRate)
    const times = animations.map((animation) => Number(animation.currentTime))
    const leftAfterRise = await cleared(rising)
    return {
      authored,
      held,
      heldCount,
      leftAfterRelease,
      released,
      style: el.getAttribute('style'),
      before,
      straightAfter,
      rates,
      times,
      leftAfterRise,
      risingBox: boxOf(rising),
    }
  })
  expect(result.heldCount).toBe(2)
  expect(Math.abs(result.held[0]! - result.authored[0]!)).toBeGreaterThan(10)
  expect(result.leftAfterRelease).toBe(0)
  near(result.released, result.authored, 'released')
  expect(result.style).toBeNull()
  near(result.straightAfter, result.before, 'straight after a release during the rise')
  for (const rate of result.rates) expect(rate).toBeLessThan(0)
  for (const time of result.times) expect(time).toBeLessThan(150)
  expect(result.leftAfterRise).toBe(0)
  near(result.risingBox, result.authored, 'released during the rise')
})

test('cancelling a run mid-flight raises nothing, and a blend holding a throwing juice plays the rest', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await open(page)
  const result = await page.evaluate(async () => {
    const { play, use, makeBox, frames } = window.juiceFeedback
    const rejections: unknown[] = []
    window.addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))
    const el = makeBox()
    const run = play([{ type: 'pop' }, { type: 'shake' }, { type: 'pause', duration: 100 }, { type: 'squash' }], el)
    await frames(3)
    run.cancel()
    await run.finished
    await frames(5)
    const leftAfterCancel = el.getAnimations().length

    use({ name: 'boom', kind: 'fired', defaults: {}, reduced: 'safe', play: () => { throw new Error('a broken juice') } })
    const other = makeBox()
    let threw = false
    try {
      play([{ type: 'boom' }, { type: 'shift', x: 10 }], other)
    } catch {
      threw = true
    }
    const playing = other.getAnimations().length
    await frames(3)
    return { rejections, leftAfterCancel, threw, playing }
  })
  expect(result.rejections).toEqual([])
  expect(result.leftAfterCancel).toBe(0)
  expect(result.threw).toBe(false)
  expect(result.playing).toBe(1)
  expect(errors).toEqual([])
})

test('freeze holds animations and a mover and both carry on; scale halves a rate; a released handle stays reversed', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { play, blend, move, time, makeBox, frames } = window.juiceFeedback
    const el = makeBox()
    play([{ type: 'shift', x: 100, duration: 4000, attack: 2000 }], el)
    const [animation] = el.getAnimations()
    const moved = makeBox()
    const mover = move(moved, { response: 4000, bounce: 0 }).to({ x: 300 })
    await animation!.ready
    await frames(3)

    time.freeze(100)
    const frozenTime = Number(animation!.currentTime)
    const frozenX = mover.value.x
    await frames(3)
    const heldTime = Number(animation!.currentTime)
    const heldX = mover.value.x
    const rateDuring = animation!.playbackRate
    for (let i = 0; i < 60 && time.rate == 0; i++) await frames(1)
    await frames(3)
    const resumedTime = Number(animation!.currentTime)
    const resumedX = mover.value.x
    const rateAfter = animation!.playbackRate

    time.scale(0.5)
    const halved = animation!.playbackRate

    const hovered = makeBox()
    const hover = blend([{ type: 'scale', amount: 0.2 }])
    const held = hover.hold(hovered)
    const [handle] = hovered.getAnimations()
    held.finish()
    await held.finished
    hover.release(hovered)
    const releasedRate = handle!.playbackRate
    time.freeze(50)
    const frozenReleasedRate = handle!.playbackRate
    for (let i = 0; i < 60 && time.rate == 0; i++) await frames(1)
    const thawedReleasedRate = handle!.playbackRate
    time.scale(1)
    const restoredReleasedRate = handle!.playbackRate
    mover.stop()
    return {
      frozenTime,
      heldTime,
      frozenX,
      heldX,
      rateDuring,
      resumedTime,
      resumedX,
      rateAfter,
      halved,
      releasedRate,
      frozenReleasedRate,
      thawedReleasedRate,
      restoredReleasedRate,
    }
  })
  expect(result.rateDuring).toBe(0)
  expect(result.heldTime).toBe(result.frozenTime)
  expect(result.heldX).toBe(result.frozenX)
  expect(result.rateAfter).toBe(1)
  expect(result.resumedTime).toBeGreaterThan(result.frozenTime)
  expect(result.resumedX).toBeGreaterThan(result.frozenX)
  expect(result.halved).toBe(0.5)
  expect(result.releasedRate).toBe(-0.5)
  expect(Math.abs(result.frozenReleasedRate)).toBe(0)
  expect(result.thawedReleasedRate).toBe(-0.5)
  expect(result.restoredReleasedRate).toBe(-1)
})

test('a run on an element removed mid-play raises no error', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await open(page)
  const ended = await page.evaluate(async () => {
    const { play, makeBox, frames } = window.juiceFeedback
    const rejections: unknown[] = []
    window.addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))
    const el = makeBox()
    const run = play([{ type: 'pop' }, { type: 'shake' }, { type: 'pause', duration: 50 }, { type: 'squash' }], el)
    await frames(3)
    el.remove()
    await run.finished
    await frames(2)
    return rejections
  })
  expect(ended).toEqual([])
  expect(errors).toEqual([])
})
