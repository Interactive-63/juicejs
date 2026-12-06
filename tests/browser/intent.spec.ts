// The Intent juices in Chromium, Firefox and WebKit: press, drag with snap, edge, near, magnetic and tilt,
// by mouse, keyboard and synthetic pointers, with reduced motion, disabled elements and detaching.
import { expect, test, type Page } from '@playwright/test'

// A 300 px track holding a 40 px knob at its start, so the knob's travel is 260 px.
const TRAVEL = 260
const track = (attributes = 'juice-drag="x" juice-snap="start, end"', extra = '') =>
  `<div class="track" id="track"${extra}><button class="knob" id="k" ${attributes}>k</button></div>`

// Opens the fixture, writes the markup into the stage, runs any setup, then binds the document. Page errors
// and unhandled rejections are collected for the check after each test.
async function open(page: Page, html: string, setup = ''): Promise<void> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  ;(page as Page & { errors?: string[] }).errors = errors
  await page.goto('/fixtures/intent.html')
  await page.waitForSelector('body[data-ready]', { state: 'attached' })
  await page.evaluate(
    ({ markup, code }) => {
      document.querySelector('#stage')!.innerHTML = markup
      new Function(code)()
      ;(window as unknown as { unbind: () => void }).unbind = window.juiceIntent.bind()
    },
    { markup: html, code: setup },
  )
  await settle(page)
}

// Waits a few frames.
const settle = (page: Page, count = 3) => page.evaluate((frames) => window.juiceIntent.frames(frames), count)
// Every juice event so far, as "id:name" or "id:name:point".
const events = (page: Page) => page.evaluate(() => window.juiceIntent.events)
// An element's inline value for a property.
const inline = (page: Page, id: string, property: string) =>
  page.evaluate(([target, name]) => window.juiceIntent.inline(target!, name!), [id, property])
// How far the writer has moved an element along x, from its translate.
const offset = async (page: Page, id: string) => parseFloat((await inline(page, id, 'translate')) || '0')

// An element's box on the page.
async function box(page: Page, id: string) {
  return (await page.locator(`#${id}`).boundingBox())!
}

// Presses an element at its centre, moves by dx and dy in steps `gap` ms apart, waits `pause` ms and lets go.
async function drag(page: Page, id: string, dx: number, dy = 0, { steps = 6, gap = 16, pause = 0 } = {}): Promise<void> {
  const b = await box(page, id)
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(gap)
    await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps)
  }
  if (pause) await page.waitForTimeout(pause)
  await page.mouse.up()
}

// A quick flick: let go while still moving.
const flick = (page: Page, id: string, dx: number, dy = 0) => drag(page, id, dx, dy, { steps: 3, gap: 8 })
// A slow drag that stops before letting go, so it throws nothing.
const place = (page: Page, id: string, dx: number, dy = 0) => drag(page, id, dx, dy, { steps: 8, gap: 16, pause: 150 })

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors?: string[] }).errors ?? []).toEqual([])
  expect(await page.evaluate(() => window.juiceIntent?.rejections ?? [])).toEqual([])
})

test.describe('press', () => {
  test('answers on press-down from the point pressed, before the click, and lets go on release', async ({ page }) => {
    await open(page, `<button class="box" id="b" juice-press>b</button>`)
    const b = await box(page, 'b')
    await page.mouse.move(b.x + 50, b.y + 25)
    await page.mouse.down()
    expect(await events(page)).toEqual(['b:press'])
    expect(await page.getAttribute('#b', 'data-juice-pressed')).toBe('')
    expect(await inline(page, 'b', '--juice-press-x')).toBe('0.25')
    expect(await inline(page, 'b', '--juice-press-y')).toBe('0.25')
    await page.mouse.up()
    expect(await events(page)).toEqual(['b:press', 'b:release', 'b:click'])
    expect(await page.getAttribute('#b', 'data-juice-pressed')).toBeNull()
  })

  test('sliding off lets go with no click, and sliding back on presses again', async ({ page }) => {
    await open(page, `<button class="box" id="b" juice-press>b</button>`)
    const b = await box(page, 'b')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.mouse.move(b.x + 300, b.y + 50)
    expect(await page.getAttribute('#b', 'data-juice-pressed')).toBeNull()
    await page.mouse.move(b.x + 100, b.y + 50)
    expect(await page.getAttribute('#b', 'data-juice-pressed')).toBe('')
    await page.mouse.move(b.x + 300, b.y + 50)
    await page.mouse.up()
    const log = await events(page)
    expect(log.filter((entry) => entry.startsWith('b:'))).toEqual(['b:press', 'b:release', 'b:press', 'b:release'])
  })

  test('Space and Enter press at the centre and release on key up', async ({ page }) => {
    await open(page, `<button class="box" id="b" juice-press>b</button>`)
    await page.focus('#b')
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.down(key)
      expect(await page.getAttribute('#b', 'data-juice-pressed')).toBe('')
      expect(await inline(page, 'b', '--juice-press-x')).toBe('0.5')
      await page.keyboard.up(key)
      expect(await page.getAttribute('#b', 'data-juice-pressed')).toBeNull()
    }
    expect((await events(page)).filter((entry) => !entry.endsWith('click'))).toEqual(['b:press', 'b:release', 'b:press', 'b:release'])
  })

  test('a blend in the attribute is held while pressed, with the pointer event, and -end plays on release', async ({ page }) => {
    await open(page, `<button class="box" id="b" juice-press="probe(hold)" juice-press-end="probe(end)">b</button>`)
    const b = await box(page, 'b')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    expect(await page.evaluate(() => window.juiceIntent.held('b'))).toBe(true)
    await page.mouse.up()
    const plays = await page.evaluate(() => window.juiceIntent.plays)
    expect(plays.map((play) => [play.note, play.hold, play.event])).toEqual([
      ['hold', true, 'pointerdown'],
      ['end', false, 'pointerup'],
    ])
  })

  test('a disabled, aria-disabled or inert element does nothing, and a second pointer is ignored', async ({ page }) => {
    await open(
      page,
      `<button class="box" id="a" disabled juice-press>a</button>
       <button class="box" id="b" aria-disabled="true" juice-press>b</button>
       <div inert><button class="box" id="c" juice-press>c</button></div>
       <button class="box" id="d" juice-press>d</button>`,
    )
    for (const id of ['a', 'b', 'c']) {
      const b = await box(page, id)
      await page.mouse.click(b.x + 100, b.y + 50)
    }
    await page.evaluate(() => {
      const d = document.getElementById('d')!
      const r = d.getBoundingClientRect()
      const at = (type: string, pointerId: number, isPrimary: boolean) =>
        d.dispatchEvent(new PointerEvent(type, { pointerId, isPrimary, clientX: r.left + 10, clientY: r.top + 10, bubbles: true }))
      at('pointerdown', 1, true)
      at('pointerdown', 2, false)
      at('pointerup', 2, false)
    })
    expect((await events(page)).filter((entry) => !entry.endsWith('click'))).toEqual(['d:press'])
  })
})

test.describe('drag', () => {
  test('a press that moves less than the slop is a click; past it along the axis it is a drag', async ({ page }) => {
    await open(page, track())
    const b = await box(page, 'k')
    await page.mouse.move(b.x + 20, b.y + 20)
    await page.mouse.down()
    await page.mouse.move(b.x + 23, b.y + 20)
    await page.mouse.up()
    expect(await events(page)).toEqual(['k:click'])
    await page.mouse.down()
    await page.mouse.move(b.x + 40, b.y + 20, { steps: 2 })
    expect(await page.getAttribute('#k', 'data-juice-dragging')).toBe('')
    await page.waitForTimeout(150)
    await page.mouse.up()
    expect(await page.getAttribute('#k', 'data-juice-dragging')).toBeNull()
    expect(await events(page)).toEqual(['k:click', 'k:dragstart', 'k:dragend:start'])
  })

  test('a first move across the axis hands the gesture back and nothing moves', async ({ page }) => {
    await open(page, track())
    const b = await box(page, 'k')
    await page.mouse.move(b.x + 20, b.y + 20)
    await page.mouse.down()
    await page.mouse.move(b.x + 20, b.y + 30)
    await page.mouse.move(b.x + 80, b.y + 30, { steps: 4 })
    await page.mouse.up()
    await settle(page)
    expect((await events(page)).filter((entry) => entry.includes('drag'))).toEqual([])
    expect(await inline(page, 'k', 'translate')).toBe('')
  })

  test('the click after a drag is cancelled once, and the next click works', async ({ page }) => {
    await open(page, track())
    await place(page, 'k', 30)
    expect((await events(page)).filter((entry) => entry.endsWith('click'))).toEqual([])
    await expect.poll(() => events(page)).toContain('k:snap:start')
    await page.click('#k')
    expect((await events(page)).filter((entry) => entry.endsWith('click'))).toEqual(['k:click'])
  })

  test('a fast flick from early on lands at the end; a slow drag to 40% goes back to the start', async ({ page }) => {
    await open(page, track())
    await flick(page, 'k', 52)
    await expect.poll(() => events(page)).toContain('k:snap:end')
    expect(await offset(page, 'k')).toBe(TRAVEL)
    expect(await inline(page, 'k', '--juice-progress')).toBe('1')
    await place(page, 'k', -0.6 * TRAVEL)
    await expect.poll(() => events(page)).toContain('k:snap:start')
    expect(await inline(page, 'k', 'translate')).toBe('')
  })

  test('with finish:0.6, a slow drag to 55% goes back and one to 65% reaches the end', async ({ page }) => {
    await open(page, track('juice-drag="x, finish:0.6" juice-snap="start, end"'))
    await place(page, 'k', 0.55 * TRAVEL)
    await expect.poll(() => events(page)).toContain('k:snap:start')
    await place(page, 'k', 0.65 * TRAVEL)
    await expect.poll(() => events(page)).toContain('k:snap:end')
  })

  test('a catch in flight holds it under the pointer, fires no snap for that flight, and cancels the click', async ({ page }) => {
    // A wide knob on a slow spring, started by End, so the pointer can find it while it moves.
    await open(page, track('juice-drag="x, spring:1500 0" juice-snap="start, end" style="width: 120px"'))
    await page.focus('#k')
    await page.keyboard.press('End')
    await page.waitForTimeout(150)
    const b = await box(page, 'k')
    await page.mouse.move(b.x + 60, b.y + 20)
    await page.mouse.down()
    const caught = await offset(page, 'k')
    await settle(page, 5)
    expect(await offset(page, 'k')).toBe(caught)
    expect((await events(page)).some((entry) => entry.includes('snap'))).toBe(false)
    await page.mouse.up()
    await expect.poll(async () => (await events(page)).filter((entry) => entry.includes('snap'))).toHaveLength(1)
    expect((await events(page)).filter((entry) => entry.endsWith('click'))).toEqual([])
  })

  test('a second pointer is ignored, and pointercancel lands on the point nearest where it was', async ({ page }) => {
    await open(page, track())
    await page.evaluate(() => {
      const k = document.getElementById('k')!
      const r = k.getBoundingClientRect()
      const at = (type: string, pointerId: number, x: number, isPrimary = true) =>
        k.dispatchEvent(new PointerEvent(type, { pointerId, isPrimary, clientX: r.left + x, clientY: r.top + 20, bubbles: true, pointerType: 'touch' }))
      at('pointerdown', 1, 20)
      at('pointermove', 1, 120)
      at('pointermove', 1, 200)
      at('pointerdown', 2, 20, false)
      at('pointermove', 2, 20, false)
    })
    await settle(page)
    expect(await offset(page, 'k')).toBe(180)
    await page.evaluate(() => document.getElementById('k')!.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })))
    await expect.poll(() => events(page)).toContain('k:snap:end')
  })

  test('arrows step between points, Home and End jump, and right to left turns the arrows round', async ({ page }) => {
    await open(page, track('juice-drag="x" juice-snap="start, 50%, end"') + track('juice-drag="x" juice-snap="start, 50%, end"', ' dir="rtl"').replace(/id="(k|track)"/g, 'id="$1-rtl"'))
    await page.focus('#k')
    const at = (id: string) => page.getAttribute(`#${id}`, 'data-juice-point')
    await page.keyboard.press('ArrowRight')
    expect(await at('k')).toBe('50%')
    await page.keyboard.press('End')
    expect(await at('k')).toBe('end')
    await page.keyboard.press('Home')
    expect(await at('k')).toBe('start')
    await page.focus('#k-rtl')
    await page.keyboard.press('Home')
    await expect.poll(() => offset(page, 'k-rtl')).toBe(TRAVEL)
    await page.keyboard.press('ArrowLeft')
    expect(await at('k-rtl')).toBe('50%')
    await expect.poll(() => offset(page, 'k-rtl')).toBe(TRAVEL / 2)
  })

  test('past the end it resists, with the stretch in --juice-progress, and springs back on release', async ({ page }) => {
    await open(page, track())
    const b = await box(page, 'k')
    await page.mouse.move(b.x + 20, b.y + 20)
    await page.mouse.down()
    await page.mouse.move(b.x + 20 + TRAVEL + 100, b.y + 20, { steps: 10 })
    await settle(page)
    // The feel reference's formula for 100 px past the end of a 300 px track at give 0.73.
    expect(await offset(page, 'k')).toBeCloseTo(TRAVEL + 58.713, 1)
    expect(Number(await inline(page, 'k', '--juice-progress'))).toBeGreaterThan(1.2)
    await page.waitForTimeout(150)
    await page.mouse.up()
    await expect.poll(() => events(page)).toContain('k:snap:end')
    expect(await inline(page, 'k', '--juice-progress')).toBe('1')
  })

  test('juice-at places it at once on attach, and springs it there when it changes', async ({ page }) => {
    await open(page, track('juice-drag="x" juice-snap="start, end" juice-at="end"'))
    expect(await offset(page, 'k')).toBe(TRAVEL)
    expect(await page.getAttribute('#k', 'data-juice-point')).toBe('end')
    expect(await inline(page, 'k', '--juice-progress')).toBe('1')
    await page.evaluate(() => document.getElementById('k')!.setAttribute('juice-at', 'start'))
    await expect.poll(() => events(page)).toContain('k:snap:start')
    expect(await inline(page, 'k', 'translate')).toBe('')
  })

  test('under reduced motion it still decides, and lands at once', async ({ page }) => {
    await open(page, track(), 'window.juiceIntent.config({ reducedMotion: "on" })')
    await flick(page, 'k', 52)
    await settle(page, 2)
    expect(await offset(page, 'k')).toBe(TRAVEL)
    expect(await events(page)).toContain('k:snap:end')
  })

  test('an element removed mid-drag throws nothing', async ({ page }) => {
    await open(page, track())
    const b = await box(page, 'k')
    await page.mouse.move(b.x + 20, b.y + 20)
    await page.mouse.down()
    await page.mouse.move(b.x + 60, b.y + 20, { steps: 3 })
    await page.evaluate(() => document.getElementById('track')!.remove())
    await page.mouse.move(b.x + 120, b.y + 20, { steps: 3 })
    await page.mouse.up()
    await settle(page)
  })
})

test.describe('edge, near, magnetic and tilt', () => {
  test('edge names the side a fast entry crossed, and the side it left by', async ({ page }) => {
    await open(page, `<button class="box" id="e" juice-edge>e</button>`)
    const b = await box(page, 'e')
    await page.mouse.move(b.x - 80, b.y + 60)
    await page.mouse.move(b.x + 40, b.y + 4)
    expect(await page.getAttribute('#e', 'data-juice-in')).toBe('left')
    expect(Number(await inline(page, 'e', '--juice-in-y'))).toBeCloseTo(0.227, 2)
    await page.mouse.move(b.x + 100, b.y + 160)
    expect(await page.getAttribute('#e', 'data-juice-out')).toBe('bottom')
    expect(await page.getAttribute('#e', 'data-juice-in')).toBeNull()
  })

  test('edge counts keyboard focus as in from the centre, and ignores a touch pointer', async ({ page }) => {
    await open(page, `<button class="box" id="e" juice-edge>e</button><button class="box" id="t" juice-edge>t</button>`)
    await page.evaluate(() => document.getElementById('t')!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' })))
    expect(await page.getAttribute('#t', 'data-juice-in')).toBeNull()
    await page.keyboard.press('Tab')
    expect(await page.getAttribute('#e', 'data-juice-in')).toBe('centre')
  })

  test('near is 1 inside, 0.5 halfway across its radius, and 0 beyond it', async ({ page }) => {
    await open(page, `<button class="box" id="n" juice-near>n</button>`)
    const b = await box(page, 'n')
    const near = () => inline(page, 'n', '--juice-near')
    await page.mouse.move(b.x + 100, b.y + 50)
    await expect.poll(near).toBe('1')
    await page.mouse.move(b.x + 240, b.y + 50)
    await expect.poll(near).toBe('0.5')
    expect(await inline(page, 'n', '--juice-near-x')).toBe(String(Math.round((140 / 180) * 1000) / 1000))
    await page.mouse.move(b.x + 500, b.y + 50)
    await expect.poll(near).toBe('0')
  })

  test('near measures the resting box while magnetic moves the element, and magnetic is held to its cap', async ({ page }) => {
    await open(page, `<button class="box" id="m" juice-near juice-magnetic="strength:0.5, radius:80, max:24">m</button>`)
    const b = await box(page, 'm')
    await page.mouse.move(b.x + 190, b.y + 50)
    await expect.poll(() => offset(page, 'm')).toBeCloseTo(24, 3)
    expect(await inline(page, 'm', '--juice-near')).toBe('1')
    expect(await inline(page, 'm', '--juice-near-x')).toBe('0.5')
  })

  test('tilt turns the near side towards the viewer with one axis-angle rotate', async ({ page }) => {
    await open(page, `<div style="perspective: 600px"><button class="box" id="t" juice-tilt>t</button></div>`)
    const b = await box(page, 't')
    await page.mouse.move(b.x + 190, b.y + 50)
    // Engines may write the axis in short form (y -7.2deg); either way it turns -7.2 degrees about y.
    await expect.poll(() => inline(page, 't', 'rotate')).toMatch(/^(0 -7\.2 0 7\.2deg|y -7\.2deg|0 -1 0 7\.2deg)$/)
  })

  test('under reduced motion magnetic and tilt do not attach', async ({ page }) => {
    await open(
      page,
      `<div style="perspective: 600px"><button class="box" id="m" juice-magnetic juice-tilt>m</button></div>`,
      'window.juiceIntent.config({ reducedMotion: "on" })',
    )
    const b = await box(page, 'm')
    await page.mouse.move(b.x + 190, b.y + 50)
    await page.waitForTimeout(200)
    expect(await page.getAttribute('#m', 'style')).toBeNull()
  })
})

test('after unbind, nothing the juices wrote is left on any element', async ({ page }) => {
  await open(
    page,
    `${track('juice-drag="both" juice-snap="start, end"')}
     <div style="perspective: 600px"><button class="box" id="b" juice-press juice-near juice-edge juice-magnetic juice-tilt>b</button></div>`,
  )
  await flick(page, 'k', 120)
  const b = await box(page, 'b')
  await page.mouse.move(b.x + 150, b.y + 40, { steps: 4 })
  await page.mouse.down()
  await settle(page, 4)
  await page.evaluate(() => (window as unknown as { unbind: () => void }).unbind())
  await page.mouse.up()
  await settle(page, 4)
  const left = await page.evaluate(() =>
    [...document.querySelectorAll('#k, #b')].flatMap((el) =>
      [...el.attributes].map((attribute) => attribute.name).filter((name) => name == 'style' || name.startsWith('data-juice-')),
    ),
  )
  expect(left).toEqual([])
})
