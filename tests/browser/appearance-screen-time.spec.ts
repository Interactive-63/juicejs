// Appearance, screen and time in Chromium, Firefox and WebKit: each appearance juice leaving the element as
// authored, filters adding to the element's own, hold and release, flicker and the flash limit, draw and
// reveal, the screen juices and the shared overlay, freeze and slow-downs, reduced motion, and elements removed
// mid-play.
import { expect, test, type Page } from '@playwright/test'

const LOOKS = ['fade', 'tint', 'flash', 'flicker', 'blur', 'glow', 'reveal']
const HELD_LOOKS = ['fade', 'tint', 'flash', 'blur', 'glow', 'reveal']
const PROPS = ['opacity', 'background-color', 'color', 'filter', 'clip-path']
const SHAPE_PROPS = ['opacity', 'stroke-dasharray', 'stroke-dashoffset']
const TICK = '<polyline points="5,12.5 10,17.5 19,7" pathLength="1"/>'
const CURVE = '<path d="M2 12 C 6 2, 18 22, 22 12"/>'
const HIDDEN_PAST = 1.01
const PX_TOLERANCE = 1
const HELD_DURATION_SCALE = 0.25

// Opens the fixture page once the library is on the window. Page errors are collected for the test to check,
// with any unhandled rejection raised as one, and warnings kept apart.
async function open(page: Page): Promise<{ errors: string[]; warnings: string[] }> {
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => void (message.type() == 'warning' && warnings.push(message.text())))
  await page.goto('/fixtures/appearance-screen-time.html')
  await page.waitForSelector('body[data-ready]')
  await page.evaluate(() =>
    window.addEventListener('unhandledrejection', (event) => {
      throw new Error(`Unhandled rejection: ${String(event.reason)}`)
    }),
  )
  return { errors, warnings }
}

// The numbers in a computed value, in order.
function numbers(value: string): number[] {
  return [...value.matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map((match) => Number(match[0]))
}

test('each appearance juice plays, and at its end leaves the element as authored with nothing on it', async ({ page }) => {
  const { errors } = await open(page)
  const results = await page.evaluate(
    async ([looks, props, shapeProps, shapes]) => {
      const { play, makeBox, makeShape, styleOf } = window.juiceLook
      const out: { name: string; playing: number; left: number; style: string | null; now: object; authored: object }[] = []
      // Plays one juice on an element to its end and records what it left.
      const check = async (name: string, el: Element, names: string[]) => {
        const authored = styleOf(el, names)
        const run = play([{ type: name }], el)
        const playing = el.getAnimations().length
        run.finish()
        await run.finished
        out.push({ name, playing, left: el.getAnimations().length, style: el.getAttribute('style'), now: styleOf(el, names), authored })
        el.remove()
      }
      for (const name of looks) await check(name, makeBox('filtered'), props)
      for (const markup of shapes) await check('draw', makeShape(markup), shapeProps)
      return out
    },
    [LOOKS, PROPS, SHAPE_PROPS, [TICK, CURVE]] as const,
  )
  for (const result of results) {
    expect.soft(result.playing, `${result.name} plays`).toBeGreaterThan(0)
    expect.soft(result.left, `${result.name} leaves no animations`).toBe(0)
    expect.soft(result.style, `${result.name} leaves no inline style`).toBeNull()
    expect.soft(result.now, `${result.name} leaves the authored style`).toEqual(result.authored)
  }
  expect(errors).toEqual([])
})

test("flash, blur and glow add to the element's own filter at their peaks, and leave it alone afterwards", async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(() => {
    const { blend, makeBox } = window.juiceLook
    const el = makeBox('filtered')
    const authored = getComputedStyle(el).filter
    const stack = blend([{ type: 'flash' }, { type: 'blur' }, { type: 'glow', color: 'red' }])
    stack.hold(el)
    const animations = el.getAnimations()
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = Number(animation.effect!.getComputedTiming().endTime)
    }
    const peak = getComputedStyle(el).filter
    stack.stop(el)
    return { authored, peak, after: getComputedStyle(el).filter, count: animations.length }
  })
  expect(result.count).toBe(3)
  expect(result.peak.startsWith(result.authored), `${result.peak} starts with ${result.authored}`).toBe(true)
  for (const part of ['brightness(1.8)', 'blur(4px)', 'drop-shadow']) expect(result.peak).toContain(part)
  expect(result.after).toBe(result.authored)
  expect(errors).toEqual([])
})

test('a hold on each appearance juice reaches its peak, and a release brings the element back as authored', async ({ page }) => {
  const { errors } = await open(page)
  const results = await page.evaluate(
    async ([looks, props, shapeProps, tick, scale]) => {
      const { blend, config, makeBox, makeShape, styleOf, until } = window.juiceLook
      config({ durationScale: scale })
      const out: { name: string; changed: boolean; cleared: boolean; back: object; authored: object }[] = []
      // Holds one juice until it rests at its peak, then releases it until nothing is left.
      const check = async (name: string, el: Element, names: string[]) => {
        const authored = styleOf(el, names)
        const held = blend([{ type: name }])
        held.hold(el)
        await until(() => el.getAnimations().every((animation) => animation.playState == 'finished'))
        const peak = styleOf(el, names)
        held.release(el)
        const cleared = await until(() => el.getAnimations().length == 0)
        out.push({ name, changed: JSON.stringify(peak) != JSON.stringify(authored), cleared, back: styleOf(el, names), authored })
        el.remove()
      }
      for (const name of looks) await check(name, makeBox('filtered'), props)
      await check('draw', makeShape(tick), shapeProps)
      return out
    },
    [HELD_LOOKS, PROPS, SHAPE_PROPS, TICK, HELD_DURATION_SCALE] as const,
  )
  for (const result of results) {
    expect.soft(result.changed, `${result.name} reaches a peak`).toBe(true)
    expect.soft(result.cleared, `${result.name} clears after release`).toBe(true)
    expect.soft(result.back, `${result.name} is back as authored`).toEqual(result.authored)
  }
  expect(errors).toEqual([])
})

test('flicker dips at its rate held to the flash limit, and its dips count against three flashes a second', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(() => {
    const { play, makeBox, seek } = window.juiceLook
    const el = makeBox()
    play([{ type: 'flicker', rate: 10, duration: 1000 }], el)
    const [animation] = el.getAnimations()
    const timing = animation!.effect!.getComputedTiming()
    const at = (ms: number) => (seek([animation!], ms), getComputedStyle(el).opacity)
    const readings = [at(100), at(250), at(433)]
    animation!.cancel()
    const other = makeBox()
    play([{ type: 'flash' }], other)
    return { iterations: timing.iterations, duration: Number(timing.duration), readings, refused: other.getAnimations().length == 0 }
  })
  expect(result.iterations).toBe(3)
  expect(result.duration).toBeCloseTo(1000 / 3)
  expect(result.readings).toEqual(['0.3', '0.9', '0.3'])
  expect(result.refused).toBe(true)
  expect(errors).toEqual([])
})

test('ten flashes in a second: three play', async ({ page }) => {
  const { errors } = await open(page)
  const playing = await page.evaluate(() => {
    const { play, makeBox } = window.juiceLook
    const boxes = Array.from({ length: 10 }, () => makeBox())
    for (const box of boxes) play([{ type: 'flash' }], box)
    return boxes.filter((box) => box.getAnimations().length).length
  })
  expect(playing).toBe(3)
  expect(errors).toEqual([])
})

test('draw moves one dash along the line with both ends hidden, keeps a removed line until stopped, and skips a box', async ({ page }) => {
  const { errors, warnings } = await open(page)
  const result = await page.evaluate(
    async ([tick, curve]) => {
      const { blend, play, makeBox, makeShape, seek } = window.juiceLook
      // The dash and its offset as computed.
      const dashOf = (el: Element) => {
        const style = getComputedStyle(el)
        return { array: style.strokeDasharray, offset: style.strokeDashoffset }
      }
      const line = makeShape(tick)
      play([{ type: 'draw' }], line)
      seek(line.getAnimations(), 0)
      const start = dashOf(line)
      const path = makeShape(curve)
      const length = path.getTotalLength()
      play([{ type: 'draw' }], path)
      seek(path.getAnimations(), 0)
      const pathStart = dashOf(path)
      const removed = makeShape(tick)
      const remove = blend([{ type: 'draw', mode: 'to' }])
      const run = remove.play(removed)
      run.finish()
      await run.finished
      const gone = { ...dashOf(removed), animations: removed.getAnimations().length }
      remove.stop(removed)
      const stopped = { ...dashOf(removed), animations: removed.getAnimations().length }
      const box = makeBox()
      play([{ type: 'draw' }], box)
      return { start, length, pathStart, gone, stopped, boxAnimations: box.getAnimations().length }
    },
    [TICK, CURVE] as const,
  )
  expect(numbers(result.start.array)).toEqual([1, 2])
  expect(numbers(result.start.offset)[0]).toBeCloseTo(HIDDEN_PAST)
  expect(numbers(result.pathStart.offset)[0]).toBeCloseTo(result.length * HIDDEN_PAST, 1)
  expect(numbers(result.gone.offset)[0]).toBeCloseTo(-HIDDEN_PAST)
  expect(result.gone.animations).toBe(1)
  expect(result.stopped.array).toBe('none')
  expect(numbers(result.stopped.offset)).toEqual([0])
  expect(result.stopped.animations).toBe(0)
  expect(result.boxAnimations).toBe(0)
  expect(warnings.filter((text) => text.includes('target:within:path'))).toHaveLength(1)
  expect(errors).toEqual([])
})

test('reveal opens from each side and from the centre, fully clipped at the start', async ({ page }) => {
  const { errors } = await open(page)
  const results = await page.evaluate(() => {
    const { play, makeBox, seek } = window.juiceLook
    const sides: Record<string, string> = {
      left: 'inset(0 100% 0 0)',
      right: 'inset(0 0 0 100%)',
      top: 'inset(0 0 100% 0)',
      bottom: 'inset(100% 0 0 0)',
      center: 'inset(50%)',
    }
    return Object.entries(sides).map(([from, clip]) => {
      const el = makeBox()
      play([{ type: 'reveal', from }], el)
      seek(el.getAnimations(), 0)
      const reference = makeBox()
      reference.style.clipPath = clip
      return { from, start: getComputedStyle(el).clipPath, expected: getComputedStyle(reference).clipPath }
    })
  })
  for (const result of results) expect.soft(result.start, `reveal from ${result.from}`).toBe(result.expected)
  expect(errors).toEqual([])
})

test('with no element marked as the screen, the screen juices do nothing and warn', async ({ page }) => {
  const { errors, warnings } = await open(page)
  const result = await page.evaluate(async () => {
    const { play, makeBox, frames } = window.juiceLook
    const button = makeBox()
    const children = document.body.children.length
    for (const name of ['screenShake', 'zoom', 'screenFlash', 'vignette']) play([{ type: name }], button)
    await frames(2)
    return { animations: document.getAnimations().length, added: document.body.children.length - children }
  })
  expect(result).toEqual({ animations: 0, added: 0 })
  expect(warnings.filter((text) => text.includes('has no targets'))).toHaveLength(4)
  expect(errors).toEqual([])
})

test('screen shake moves the screen and leaves it as authored, while a fixed element outside it stays put', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(async () => {
    const { play, makeBox, makeScreen, centreOf, seek } = window.juiceLook
    const screen = makeScreen()
    const pinned = document.createElement('div')
    pinned.className = 'pinned'
    document.body.append(pinned)
    const before = centreOf(screen)
    const pinnedBefore = centreOf(pinned)
    const run = play([{ type: 'screenShake', amp: 20 }], makeBox())
    seek(screen.getAnimations(), 30)
    const during = centreOf(screen)
    const pinnedDuring = centreOf(pinned)
    run.finish()
    await run.finished
    return { before, during, pinnedBefore, pinnedDuring, after: centreOf(screen), style: screen.getAttribute('style') }
  })
  expect(Math.hypot(result.during[0]! - result.before[0]!, result.during[1]! - result.before[1]!)).toBeGreaterThan(0.5)
  expect(result.pinnedDuring).toEqual(result.pinnedBefore)
  expect(result.after).toEqual(result.before)
  expect(result.style).toBeNull()
  expect(errors).toEqual([])
})

test("zoom keeps the point under the pointer, or the viewport's centre, still at its peak", async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(() => {
    const { play, makeBox, makeScreen, makeMarker, centreOf, seek } = window.juiceLook
    const screen = makeScreen()
    const centre = [innerWidth / 2, innerHeight / 2]
    const atPointer = makeMarker(screen, 100, 150)
    const atCentre = makeMarker(screen, centre[0]!, centre[1]!)
    const button = makeBox()
    const event = new PointerEvent('pointerdown', { clientX: 100, clientY: 150 })
    const byPointer = play([{ type: 'zoom', at: 'pointer', amount: 0.5 }], button, { event })
    seek(screen.getAnimations(), 60)
    const pointerSpot = centreOf(atPointer)
    const grown = atPointer.getBoundingClientRect().width
    byPointer.stop()
    play([{ type: 'zoom', amount: 0.5 }], button)
    seek(screen.getAnimations(), 60)
    return { pointerSpot, grown, centreSpot: centreOf(atCentre), centre }
  })
  expect(Math.abs(result.pointerSpot[0]! - 100)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(Math.abs(result.pointerSpot[1]! - 150)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(result.grown).toBeCloseTo(3, 1)
  expect(Math.abs(result.centreSpot[0]! - result.centre[0]!)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(Math.abs(result.centreSpot[1]! - result.centre[1]!)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(errors).toEqual([])
})

test('screen flash and vignette play on one overlay on the body, once a firing, hidden, unclickable, and leave nothing', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(async () => {
    const { blend, config, play, makeBox, makeScreen, seek, frames, until } = window.juiceLook
    config({ flashLimit: 0 })
    makeScreen()
    const screen = makeScreen()
    const button = makeBox()
    play([{ type: 'screenFlash' }], button)
    const overlay = document.querySelector<HTMLElement>('body > [aria-hidden="true"]')!
    const style = getComputedStyle(overlay)
    const placed = { parent: overlay.parentElement == document.body, position: style.position, pointer: style.pointerEvents, z: style.zIndex }
    const layers = overlay.children.length
    const layer = overlay.firstElementChild!
    seek(layer.getAnimations(), 20)
    const peak = getComputedStyle(layer).opacity
    const beneath = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
    const through = beneath == screen
    layer.getAnimations()[0]!.play()
    const cleared = await until(() => overlay.children.length == 0)

    play([{ type: 'vignette' }], button)
    const reused = document.querySelectorAll('body > [aria-hidden="true"]').length == 1 && overlay.children.length == 1
    await until(() => overlay.children.length == 0)

    const held = blend([{ type: 'screenFlash' }])
    held.hold(button)
    await frames(20)
    const heldLayers = overlay.children.length
    held.release(button)
    const released = await until(() => overlay.children.length == 0)

    const spam = blend([{ type: 'vignette' }])
    for (let i = 0; i < 50; i++) spam.play(button)
    await frames(3)
    const spamLayers = overlay.children.length
    spam.stop(button)
    await until(() => overlay.children.length == 0)

    overlay.remove()
    play([{ type: 'vignette' }], button)
    const back = overlay.parentElement == document.body && overlay.children.length == 1
    return { placed, layers, peak, through, cleared, reused, heldLayers, released, spamLayers, back }
  })
  expect(result.placed).toEqual({ parent: true, position: 'fixed', pointer: 'none', z: '2147483000' })
  expect(result.layers).toBe(1)
  expect(result.peak).toBe('0.35')
  expect(result.through).toBe(true)
  expect(result.cleared).toBe(true)
  expect(result.reused).toBe(true)
  expect(result.heldLayers).toBe(1)
  expect(result.released).toBe(true)
  expect(result.spamLayers).toBe(1)
  expect(result.back).toBe(true)
  expect(errors).toEqual([])
})

test('freeze holds a running animation and a stepped spring at once, both carry on, and its run finishes', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(async () => {
    const { play, move, time, makeBox, frames } = window.juiceLook
    const el = makeBox()
    play([{ type: 'shift', x: 100, duration: 4000, attack: 2000 }], el)
    const [animation] = el.getAnimations()
    const moved = makeBox()
    const mover = move(moved, { response: 4000, bounce: 0 }).to({ x: 300 })
    await animation!.ready
    await frames(3)
    const run = play([{ type: 'freeze', duration: 100 }], makeBox())
    const rateAtOnce = time.rate
    const frozenTime = Number(animation!.currentTime)
    const frozenX = mover.value.x
    await frames(3)
    const held = [Number(animation!.currentTime) == frozenTime, mover.value.x == frozenX]
    await run.finished
    for (let i = 0; i < 60 && time.rate == 0; i++) await frames(1)
    await frames(3)
    const carried = [Number(animation!.currentTime) > frozenTime, mover.value.x > frozenX]
    mover.stop()
    return { rateAtOnce, held, carried, rateAfter: time.rate }
  })
  expect(result).toEqual({ rateAtOnce: 0, held: [true, true], carried: [true, true], rateAfter: 1 })
  expect(errors).toEqual([])
})

test('timeScale slows animations and the clock for its real duration, and overlapping ones put the right rate back', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(async () => {
    const { play, time, makeBox, frames } = window.juiceLook
    const el = makeBox()
    play([{ type: 'shift', x: 100, duration: 4000, attack: 2000 }], el)
    const [animation] = el.getAnimations()
    const button = makeBox()
    const slow = play([{ type: 'timeScale', rate: 0.5, duration: 200 }], button)
    const during = [time.rate, animation!.playbackRate]
    await slow.finished
    const after = [time.rate, animation!.playbackRate]
    const first = play([{ type: 'timeScale', rate: 0.3, duration: 300 }], button)
    await frames(3)
    const second = play([{ type: 'timeScale', rate: 0.5, duration: 100 }], button)
    const both = time.rate
    await second.finished
    const afterSecond = time.rate
    await first.finished
    return { during, after, both, afterSecond, afterFirst: time.rate }
  })
  expect(result).toEqual({ during: [0.5, 0.5], after: [1, 1], both: 0.5, afterSecond: 0.3, afterFirst: 1 })
  expect(errors).toEqual([])
})

test('under reduced motion flicker, screen shake and zoom do not play, draw and reveal fade, and the rest play', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(
    async ([tick]) => {
      const { config, play, time, makeBox, makeScreen, makeShape } = window.juiceLook
      config({ reducedMotion: 'on', flashLimit: 0 })
      const screen = makeScreen()
      // The properties each animation on an element moves.
      const moves = (el: Element) =>
        el.getAnimations().flatMap((animation) =>
          (animation.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame).filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key))),
        )
      const out: Record<string, unknown> = {}
      for (const name of ['flicker', 'fade', 'tint', 'flash', 'blur', 'glow', 'reveal']) {
        const el = makeBox()
        play([{ type: name }], el)
        out[name] = [...new Set(moves(el))]
      }
      const line = makeShape(tick)
      play([{ type: 'draw' }], line)
      out.draw = [...new Set(moves(line))]
      const button = makeBox()
      play([{ type: 'screenShake' }, { type: 'zoom' }], button)
      out.screen = screen.getAnimations().length
      play([{ type: 'screenFlash' }, { type: 'vignette' }], button)
      out.overlay = document.querySelector('body > [aria-hidden="true"]')?.children.length ?? 0
      play([{ type: 'timeScale', rate: 0.5 }], button)
      out.rate = time.rate
      return out
    },
    [TICK] as const,
  )
  expect(result).toEqual({
    flicker: [],
    fade: ['opacity'],
    tint: ['backgroundColor'],
    flash: ['filter'],
    blur: ['filter'],
    glow: ['filter'],
    reveal: ['opacity'],
    draw: ['opacity'],
    screen: 0,
    overlay: 2,
    rate: 0.5,
  })
  expect(errors).toEqual([])
})

test('elements removed mid-play, the screen among them, raise nothing', async ({ page }) => {
  const { errors } = await open(page)
  await page.evaluate(
    async ([tick]) => {
      const { play, makeBox, makeScreen, makeShape, frames } = window.juiceLook
      const screen = makeScreen()
      const el = makeBox()
      const line = makeShape(tick)
      const runs = [
        play([{ type: 'fade' }, { type: 'glow' }, { type: 'flicker' }, { type: 'reveal' }, { type: 'tint' }], el),
        play([{ type: 'draw' }], line),
        play([{ type: 'screenShake' }, { type: 'zoom' }, { type: 'screenFlash' }, { type: 'vignette' }], el),
      ]
      await frames(3)
      el.remove()
      line.remove()
      screen.remove()
      await Promise.all(runs.map((run) => run.finished))
      await frames(3)
    },
    [TICK] as const,
  )
  expect(errors).toEqual([])
})
