// Audio, haptics, particles and text in Chromium, Firefox and WebKit: sound off until turned on and silent
// before the first gesture, a late or failed file dropped quietly, one canvas that comes and goes with the
// particles and lets clicks through, floating text placed and cleared, countUp, scramble and roll leaving plain
// text without moving the line, the reduced-motion forms, vibrate without the API, and elements removed mid-play.
import { expect, test, type Page } from '@playwright/test'
import { openPage } from '../helpers/browser.js'

const HELD_MS = 300
const PX_TOLERANCE = 1.5
// Browsers round a width to a fraction of a pixel, once for each column of a roll.
const ROLL_TOLERANCE = 0.5
const MANY = 50
// How far past its box a slanted letter is looked for, enough to reach the tail of an f on the left.
const LEAN_PX = 12
// Node's Buffer, which a fulfilled route's body takes; the suite carries no Node types, so it is named here.
const NodeBuffer = (globalThis as unknown as { Buffer: { from(bytes: number[]): string } }).Buffer

// Opens the fixture page once the library is on the window. Page errors are collected for the test to check,
// with any unhandled rejection raised as one.
async function open(page: Page, query = ''): Promise<{ errors: string[] }> {
  return openPage(page, `/fixtures/audio-particles-text.html${query}`, { rejections: true })
}

test('with sound off nothing is made or started, even after a click', async ({ page }) => {
  const { errors } = await open(page)
  await page.click('#press')
  const counts = await page.evaluate(async () => {
    const { play, makeBox, frames, counts } = window.juiceMore
    play([{ type: 'blip' }, { type: 'sound', src: 'tone' }], makeBox())
    await frames(10)
    return { ...counts }
  })
  expect([counts.contexts, counts.starts]).toEqual([0, 0])
  expect(errors).toEqual([])
})

test("with sound on, nothing is made before the first gesture where the engine can tell, and a click's own blip and sound start", async ({ page }) => {
  const { errors } = await open(page, '?early')
  test.skip(!(await page.evaluate(() => window.juiceMore.hasAudio)), 'This engine build has no Web Audio.')
  const before = await page.evaluate(async () => {
    const { play, preload, counts, early } = window.juiceMore
    await preload('tone')
    document.querySelector('#press')!.addEventListener('click', () => play([{ type: 'blip' }, { type: 'sound', src: 'tone' }], document.querySelector('#press')!))
    return { ...counts, early: early! }
  })
  if (before.early.tells && before.early.active === false) expect([before.early.contexts, before.early.starts]).toEqual([0, 0])
  await page.click('#press')
  const after = await page.evaluate(async () => {
    const { until, counts } = window.juiceMore
    await until(() => counts.starts >= 2, 60)
    return { ...counts }
  })
  expect(after.contexts).toBe(1)
  expect(after.starts - before.starts).toBe(2)
  expect(errors).toEqual([])
})

test('a file that fails and a file held back past 100 ms start nothing and raise nothing', async ({ page }) => {
  const { errors } = await open(page)
  const bytes = await page.evaluate(() => Array.from(window.juiceMore.toneBytes()))
  await page.route('**/missing.wav', (route) => route.fulfill({ status: 404 }))
  await page.route('**/held.wav', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, HELD_MS))
    await route.fulfill({ body: NodeBuffer.from(bytes), contentType: 'audio/wav' })
  })
  await page.evaluate(() => window.juiceMore.config({ sound: true }))
  await page.click('#press')
  const counts = await page.evaluate(
    async ([heldMs]) => {
      const { play, makeBox, frames, counts } = window.juiceMore
      await frames(5)
      const before = counts.starts
      const runs = [play([{ type: 'sound', src: '/missing.wav' }], makeBox()), play([{ type: 'sound', src: '/held.wav' }], makeBox())]
      await Promise.all(runs.map((run) => run.finished))
      await new Promise((resolve) => setTimeout(resolve, heldMs + 200))
      await frames(5)
      return { started: counts.starts - before }
    },
    [HELD_MS] as const,
  )
  expect(counts.started).toBe(0)
  expect(errors).toEqual([])
})

test('one canvas comes with the first particles, holds the cap, lets clicks through and goes a second after the last', async ({ page }) => {
  const { errors } = await open(page)
  const first = await page.evaluate(
    async ([many]) => {
      const { play, makeBox, frames, clock, config, particles } = window.juiceMore
      const idle = { canvas: document.querySelectorAll('canvas').length, running: clock.running }
      const box = makeBox()
      for (let i = 0; i < many; i++) {
        play([{ type: 'burst' }], box)
        play([{ type: 'sparks' }], box)
      }
      play([{ type: 'confetti' }], box)
      await frames(2)
      const canvases = document.querySelectorAll('canvas')
      const canvas = canvases[0]!
      const style = getComputedStyle(canvas)
      return {
        idle,
        canvases: canvases.length,
        onBody: canvas.parentElement == document.body,
        hidden: canvas.getAttribute('aria-hidden'),
        style: [style.position, style.pointerEvents, style.zIndex],
        held: particles.length,
        cap: config().maxParticles,
      }
    },
    [MANY] as const,
  )
  expect(first.idle).toEqual({ canvas: 0, running: false })
  expect(first.canvases).toBe(1)
  expect(first.onBody).toBe(true)
  expect(first.hidden).toBe('true')
  expect(first.style).toEqual(['fixed', 'none', '2147483000'])
  expect(first.held).toBe(first.cap)
  const box = await page.locator('#press').boundingBox()
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
  const after = await page.evaluate(async () => {
    const { until, frames, clock, particles, counts } = window.juiceMore
    const presses = counts.presses
    await until(() => particles.length == 0, 300)
    const stayed = document.querySelectorAll('canvas').length
    const gone = await until(() => document.querySelectorAll('canvas').length == 0, 120)
    await frames(2)
    return { presses, stayed, gone, running: clock.running }
  })
  expect(after).toEqual({ presses: 1, stayed: 1, gone: true, running: false })
  expect(errors).toEqual([])
})

test('under reduced motion a burst throws a quarter of its particles', async ({ page }) => {
  const { errors } = await open(page)
  const count = await page.evaluate(() => {
    const { config, play, makeBox, particles } = window.juiceMore
    config({ reducedMotion: 'on' })
    play([{ type: 'burst' }], makeBox())
    return particles.length
  })
  expect(count).toBe(4)
  expect(errors).toEqual([])
})

test("floating text starts at the pointer in the target's font and colour, hidden from readers, and leaves nothing", async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(
    async ([many]) => {
      const { play, makeBox, seek, until } = window.juiceMore
      const box = makeBox('clear')
      box.setAttribute('juice-text', '+5')
      const event = new PointerEvent('pointerup', { clientX: 100, clientY: 150 })
      const run = play([{ type: 'floatText' }], box, { event })
      const span = document.querySelector<HTMLElement>('body > .juice-float')!
      seek(span.getAnimations(), 0)
      const { left, top, width, height } = span.getBoundingClientRect()
      const own = getComputedStyle(span)
      const target = getComputedStyle(box)
      const read = {
        text: span.textContent,
        centre: [left + width / 2, top + height / 2],
        font: [own.fontFamily, own.fontSize, own.fontWeight, own.fontStyle],
        targetFont: [target.fontFamily, target.fontSize, target.fontWeight, target.fontStyle],
        color: own.color,
        targetColor: target.color,
        hidden: span.getAttribute('aria-hidden'),
        pointer: own.pointerEvents,
      }
      span.getAnimations()[0]!.play()
      await run.finished
      const gone = await until(() => !document.querySelector('.juice-float'))
      const runs = Array.from({ length: many }, () => play([{ type: 'floatText' }], box))
      await Promise.all(runs.map((each) => each.finished))
      const allGone = await until(() => !document.querySelector('.juice-float'))
      return { ...read, gone, allGone }
    },
    [MANY] as const,
  )
  expect(result.text).toBe('+5')
  expect(Math.abs(result.centre[0]! - 100)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(Math.abs(result.centre[1]! - 150)).toBeLessThanOrEqual(PX_TOLERANCE)
  expect(result.font).toEqual(result.targetFont)
  expect(result.color).toBe(result.targetColor)
  expect(result.hidden).toBe('true')
  expect(result.pointer).toBe('none')
  expect(result.gone).toBe(true)
  expect(result.allGone).toBe(true)
  expect(errors).toEqual([])
})

test('a slanted letter that leans out of its box is drawn whole while it floats', async ({ page }) => {
  const { errors } = await open(page)
  const { left, right, top, height } = await page.evaluate(async () => {
    const { play, makeBox, frames } = window.juiceMore
    const box = makeBox('clear')
    box.style.font = 'italic 700 90px/1 "Times New Roman", serif'
    // Slow enough to look at while it moves, since a paused one is drawn another way.
    const event = new PointerEvent('pointerup', { clientX: 400, clientY: 300 })
    play([{ type: 'floatText', text: 'fjf', rise: 1, drift: 0, duration: 1e6 }], box, { event })
    const span = document.querySelector<HTMLElement>('body > .juice-float')!
    document.querySelector('#stage')!.remove()
    await frames(2)
    const { left, right, top, height } = span.getBoundingClientRect()
    return { left, right, top, height }
  })
  // One picture of the text and a strip either side: Safari's engine leaves text out of a picture its box is not in.
  const clip = { x: left - LEAN_PX, y: top, width: right - left + 2 * LEAN_PX, height }
  const picture = (await page.screenshot({ clip })).toString('base64')
  // Whether anything is drawn in the strip at each end, which is white where nothing is.
  const drawn = await page.evaluate(
    async ([source, share]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${source}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
      const pen = canvas.getContext('2d')!
      pen.drawImage(image, 0, 0)
      // A pixel short of the box, whose edge falls between two.
      const wide = Math.floor(image.width * share) - 1
      return [0, image.width - wide].map((x) => pen.getImageData(x, 0, wide, image.height).data.some((part) => part < 255))
    },
    [picture, LEAN_PX / clip.width] as const,
  )
  expect(drawn).toEqual([true, true])
  expect(errors).toEqual([])
})

test('countUp, scramble and roll end as plain text on the exact value with no added label, and roll keeps the line still', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(async () => {
    const { play, seek } = window.juiceMore
    const figure = document.querySelector<HTMLElement>('#figure')!
    const line = figure.parentElement!
    const base = document.querySelector('#base')!
    // The figure's state: its text, its child elements and its label.
    const state = () => ({ text: figure.textContent, children: figure.childElementCount, label: figure.getAttribute('aria-label') })
    figure.textContent = '0'
    const counted = play([{ type: 'countUp', to: 1250 }], figure)
    await counted.finished
    const afterCount = state()
    const scrambled = play([{ type: 'scramble' }], figure)
    const scrambledLabel = figure.getAttribute('aria-label')
    await scrambled.finished
    const afterScramble = state()
    figure.textContent = '1,299'
    const before = { height: line.getBoundingClientRect().height, baseline: base.getBoundingClientRect().bottom }
    const rolled = play([{ type: 'roll', to: '1,300' }], figure)
    const midLabel = figure.getAttribute('aria-label')
    const columns = figure.childElementCount
    const animations = figure.getAnimations({ subtree: true })
    seek(animations, 120)
    const mid = { height: line.getBoundingClientRect().height, baseline: base.getBoundingClientRect().bottom }
    for (const animation of animations) animation.play()
    await rolled.finished
    return { afterCount, scrambledLabel, afterScramble, before, mid, midLabel, columns, afterRoll: state() }
  })
  expect(result.afterCount).toEqual({ text: '1,250', children: 0, label: null })
  expect(result.scrambledLabel).toBe('1,250')
  expect(result.afterScramble).toEqual({ text: '1,250', children: 0, label: null })
  expect([result.columns, result.midLabel]).toEqual([1, '1,300'])
  expect(result.mid.height).toBeLessThanOrEqual(result.before.height + 0.01)
  expect(result.mid.baseline).toBeLessThanOrEqual(result.before.baseline + 0.01)
  expect(result.afterRoll).toEqual({ text: '1,300', children: 0, label: null })
  expect(errors).toEqual([])
})

// A roll's columns measure the old and new text a character at a time, so both ends land where plain text does.
test('roll starts just where the old text is and ends just where the new one is, whatever the widths, under a turn and in a page read from the right', async ({ page }) => {
  const { errors } = await open(page)
  const found = await page.evaluate(() => {
    const { play, seek } = window.juiceMore
    const figure = document.querySelector<HTMLElement>('#figure')!
    const line = figure.parentElement!
    // The box in the page, which moves if the text's width, height or place does.
    const box = () => (({ left, right, top, bottom }) => [left, right, top, bottom])(figure.getBoundingClientRect())
    // How far apart two boxes are at their furthest edge.
    const apart = (a: number[], b: number[]) => Math.max(...a.map((edge, i) => Math.abs(edge - b[i]!)))
    const off: Record<string, number[]> = {}
    for (const look of ['', 'display:inline-block;rotate:5deg;scale:.8 1.2', 'letter-spacing:.1em']) {
      for (const dir of ['ltr', 'rtl']) {
        for (const [old, next] of [['1,250', '3,847'], ['999', '1,000'], ['1,000', '999'], ['$71.10', '$148.75']] as const) {
          line.dir = dir
          figure.style.cssText = `font:40px Georgia,serif;${look}`
          figure.textContent = next
          const ends = box()
          figure.textContent = old
          const starts = box()
          const rolled = play([{ type: 'roll', to: next }], figure)
          const animations = figure.getAnimations({ subtree: true })
          seek(animations, 0)
          const first = apart(box(), starts)
          for (const animation of animations) animation.currentTime = Number(animation.effect!.getComputedTiming().endTime) - 0.01
          off[`${old} to ${next}, ${dir}, ${look || 'plain'}`] = [first, apart(box(), ends)]
          rolled.finish()
        }
      }
    }
    return off
  })
  for (const [name, [first, last]] of Object.entries(found)) {
    expect(first, `${name}: first frame`).toBeLessThanOrEqual(ROLL_TOLERANCE)
    expect(last, `${name}: last frame`).toBeLessThanOrEqual(ROLL_TOLERANCE)
  }
  expect(errors).toEqual([])
})

test('under reduced motion countUp and roll write their value at once, and scramble does not play', async ({ page }) => {
  const { errors } = await open(page)
  const result = await page.evaluate(() => {
    const { config, play } = window.juiceMore
    config({ reducedMotion: 'on' })
    const figure = document.querySelector<HTMLElement>('#figure')!
    play([{ type: 'countUp', to: 42 }], figure)
    const counted = figure.textContent
    play([{ type: 'scramble' }], figure)
    const scrambled = [figure.textContent, figure.hasAttribute('aria-label')]
    play([{ type: 'roll', to: '1,300' }], figure)
    return { counted, scrambled, rolled: [figure.textContent, figure.childElementCount] }
  })
  expect(result).toEqual({ counted: '42', scrambled: ['42', false], rolled: ['1,300', 0] })
  expect(errors).toEqual([])
})

test('vibrate does not throw where the device cannot, and elements removed mid-play raise nothing', async ({ page }) => {
  const { errors } = await open(page)
  await page.click('#press')
  await page.evaluate(async () => {
    const { config, play, makeBox, frames } = window.juiceMore
    config({ sound: true })
    const missing = !('vibrate' in navigator)
    const box = makeBox()
    play([{ type: 'vibrate', pattern: '10,40,10' }], box)
    if (!missing) Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })
    play([{ type: 'vibrate' }], box)
    const figure = document.querySelector<HTMLElement>('#figure')!
    const runs = [
      play([{ type: 'burst' }, { type: 'confetti' }, { type: 'floatText' }, { type: 'blip' }, { type: 'sound', src: 'tone' }], box),
      play([{ type: 'roll', to: '9,999' }], figure),
    ]
    await frames(3)
    box.remove()
    figure.remove()
    await Promise.all(runs.map((run) => run.finished))
    await frames(3)
  })
  expect(errors).toEqual([])
})
