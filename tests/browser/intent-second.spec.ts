// Intent's second half in Chromium, Firefox and WebKit: hold, intent, linger, toward, quiet and patience, by mouse,
// keyboard and synthetic pointers, with disabled elements, right to left, reduced motion, removal and detaching.
import { expect, test, type Page } from '@playwright/test'

// Opens the fixture, writes the markup into the stage, runs any setup, then binds the document. Page errors are
// collected for the check after each test.
async function open(page: Page, html: string, setup = ''): Promise<void> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  ;(page as Page & { errors?: string[] }).errors = errors
  await page.goto('/fixtures/intent-second.html')
  await page.waitForSelector('body[data-ready]', { state: 'attached' })
  await page.evaluate(
    ({ markup, code }) => {
      document.querySelector('#stage')!.innerHTML = markup
      new Function(code)()
      ;(window as unknown as { unbind: () => void }).unbind = window.juiceSecond.bind()
    },
    { markup: html, code: setup },
  )
  await settle(page)
}

// Waits a few frames.
const settle = (page: Page, count = 3) => page.evaluate((frames) => window.juiceSecond.frames(frames), count)
// Every juice event so far, and the clicks.
const events = (page: Page) => page.evaluate(() => window.juiceSecond.events)
const plays = (page: Page) => page.evaluate(() => window.juiceSecond.plays.map((play) => `${play.id}:${play.note}:${play.event}`))
const state = (page: Page, id: string, name: string) => page.getAttribute(`#${id}`, `data-juice-${name}`)
const inline = (page: Page, id: string, property: string) =>
  page.evaluate(([target, name]) => window.juiceSecond.inline(target!, name!), [id, property])
const progress = async (page: Page, id: string, name = 'progress') => parseFloat((await inline(page, id, `--juice-${name}`)) || '0')
// Synthetic pointer events on an element, at a point on the page.
const point = (page: Page, id: string, type: string, x: number, y: number, init = {}) =>
  page.evaluate(([target, kind, px, py, extra]) => window.juiceSecond.point(target as string, kind as string, px as number, py as number, extra as PointerEventInit), [id, type, x, y, init] as const)

// An element's box on the page.
async function box(page: Page, id: string) {
  return (await page.locator(`#${id}`).boundingBox())!
}

// Moves the mouse from where it is to a point in steps `gap` ms apart.
async function glide(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps: number, gap = 16): Promise<void> {
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
    await page.waitForTimeout(gap)
  }
}

// Whether every element under the stage is free of anything Juice JS wrote.
const clean = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#stage *')].every(
      (el) =>
        ![...(el as HTMLElement).style].some((name) => name.startsWith('--juice-') || ['translate', 'rotate', 'scale'].includes(name)) &&
        ![...el.attributes].some((attribute) => attribute.name.startsWith('data-juice-')),
    ),
  )

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors?: string[] }).errors ?? []).toEqual([])
  expect(await page.evaluate(() => window.juiceSecond?.rejections ?? [])).toEqual([])
})

test.describe('hold', () => {
  const button = (extra = '') => `<button class="box" id="h" juice-hold="probe(done)" juice-hold-duration="300"${extra}>h</button>`

  test('a pointer held still completes it after its duration; the blend plays once and no click follows', async ({ page }) => {
    await open(page, button())
    const b = await box(page, 'h')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.waitForTimeout(120)
    expect(await state(page, 'h', 'holding')).toBe('')
    const midway = await progress(page, 'h')
    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(1)
    await expect.poll(() => events(page)).toContain('h:hold')
    expect(await state(page, 'h', 'holding')).toBeNull()
    expect(await progress(page, 'h')).toBe(1)
    await page.waitForTimeout(100)
    expect(await progress(page, 'h')).toBe(1)
    await page.mouse.up()
    await expect.poll(() => progress(page, 'h')).toBe(0)
    expect(await plays(page)).toEqual(['h:done:pointerdown'])
    expect((await events(page)).filter((entry) => entry.endsWith('click'))).toEqual([])
  })

  test('Space and Enter held complete it, and never click it', async ({ page }) => {
    await open(page, button())
    await page.focus('#h')
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.down(key)
      await page.waitForTimeout(450)
      await page.keyboard.up(key)
    }
    expect(await events(page)).toEqual(['h:hold', 'h:hold'])
    expect((await plays(page)).length).toBe(2)
  })

  test('leaving, moving past the slop, letting go early and pointercancel cancel it, and the progress springs back', async ({ page }) => {
    await open(page, button())
    const b = await box(page, 'h')
    // Let go early.
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.waitForTimeout(100)
    await page.mouse.up()
    // Past the slop, inside the element.
    await page.mouse.down()
    await page.waitForTimeout(60)
    await page.mouse.move(b.x + 115, b.y + 50)
    await page.mouse.up()
    // Off the element by less than the slop.
    await page.mouse.move(b.x + b.width - 3, b.y + 50)
    await page.mouse.down()
    await page.waitForTimeout(60)
    await page.mouse.move(b.x + b.width + 4, b.y + 50)
    await page.mouse.up()
    // Cancelled.
    await point(page, 'h', 'pointerdown', b.x + 100, b.y + 50, { pointerId: 7, pointerType: 'touch' })
    await page.waitForTimeout(60)
    await point(page, 'h', 'pointercancel', b.x + 100, b.y + 50, { pointerId: 7, pointerType: 'touch' })
    expect((await events(page)).filter((entry) => entry.startsWith('h:hold'))).toEqual(['h:holdcancel', 'h:holdcancel', 'h:holdcancel', 'h:holdcancel'])
    expect(await state(page, 'h', 'holding')).toBeNull()
    await expect.poll(() => progress(page, 'h')).toBe(0)
    expect(await plays(page)).toEqual([])
  })

  test('the context menu of a long touch is held off while held', async ({ page }) => {
    await open(page, button())
    const b = await box(page, 'h')
    await point(page, 'h', 'pointerdown', b.x + 100, b.y + 50, { pointerId: 7, pointerType: 'touch' })
    const shown = await page.evaluate(() => document.getElementById('h')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))
    expect(shown).toBe(false)
    await point(page, 'h', 'pointerup', b.x + 100, b.y + 50, { pointerId: 7, pointerType: 'touch' })
  })

  test('a disabled button does nothing; removed mid-hold it ends without error', async ({ page }) => {
    await open(page, button(' disabled') + button().replace('id="h"', 'id="h2"'))
    const b = await box(page, 'h')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.waitForTimeout(400)
    await page.mouse.up()
    expect(await events(page)).toEqual([])
    const c = await box(page, 'h2')
    await page.mouse.move(c.x + 100, c.y + 50)
    await page.mouse.down()
    await page.evaluate(() => document.getElementById('h2')!.remove())
    await page.waitForTimeout(400)
    await page.mouse.up()
    expect(await plays(page)).toEqual([])
  })
})

test.describe('intent', () => {
  // Five menu rows on the left, each with the submenu to its right as its controls, and four tools in a row.
  const menu = (dir = '') =>
    `<div class="menu"${dir}><div class="items">${[0, 1, 2, 3, 4]
      // tabindex, as WebKit's Tab passes over links by default.
      .map((i) => `<a class="item" id="i${i}" href="#" tabindex="0" juice-intent="controls:#sub, group:menu">row ${i}</a>`)
      .join('')}</div><div class="sub" id="sub"><a href="#" id="s0">one</a><a href="#" id="s1">two</a></div></div>`
  const tools = `<div style="display: flex; gap: 0; margin-top: 40px">${[1, 2, 3, 4]
    .map((i) => `<button class="item" style="width: 80px" id="t${i}" juice-intent="delay:200, group:tools">t${i}</button>`)
    .join('')}</div><div id="away" style="height: 40px"></div>`
  const active = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-juice-active]')].map((el) => el.id))
  const centre = async (page: Page, id: string) => {
    const b = await box(page, id)
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }

  test('waits its delay, and a group stays warm for a while after', async ({ page }) => {
    await open(page, tools)
    await page.mouse.move(...(Object.values(await centre(page, 't1')) as [number, number]))
    await page.waitForTimeout(80)
    expect(await active(page)).toEqual([])
    await expect.poll(() => active(page)).toEqual(['t1'])
    await page.mouse.move(...(Object.values(await centre(page, 't2')) as [number, number]))
    expect(await active(page)).toEqual(['t2'])
    const away = await centre(page, 'away')
    await page.mouse.move(away.x, away.y + 200)
    await page.waitForTimeout(200)
    await page.mouse.move(...(Object.values(await centre(page, 't3')) as [number, number]))
    expect(await active(page)).toEqual(['t3'])
    await page.mouse.move(away.x, away.y + 200)
    await page.waitForTimeout(1000)
    await page.mouse.move(...(Object.values(await centre(page, 't4')) as [number, number]))
    expect(await active(page)).toEqual([])
    await expect.poll(() => active(page)).toEqual(['t4'])
    expect((await events(page)).filter((entry) => entry.startsWith('t'))).toEqual([
      't1:active',
      't1:inactive',
      't2:active',
      't2:inactive',
      't3:active',
      't3:inactive',
      't4:active',
    ])
  })

  test('heading diagonally for its controls keeps the first row active; the rows crossed wait', async ({ page }) => {
    await open(page, menu())
    const start = await centre(page, 'i0')
    await page.mouse.move(start.x - 60, start.y)
    await page.mouse.move(start.x, start.y, { steps: 4 })
    expect(await active(page)).toEqual(['i0'])
    const sub = await box(page, 'sub')
    await glide(page, start, { x: sub.x + 20, y: sub.y + 150 }, 12)
    expect(await active(page)).toEqual(['i0'])
    await page.waitForTimeout(400)
    expect(await active(page)).toEqual(['i0'])
    expect((await events(page)).filter((entry) => entry.startsWith('i'))).toEqual(['i0:active'])
  })

  test('stopping on a crossed row hands over after the grace; heading off course hands over at once', async ({ page }) => {
    await open(page, menu())
    const start = await centre(page, 'i0')
    await page.mouse.move(start.x - 60, start.y)
    await page.mouse.move(start.x, start.y, { steps: 4 })
    const sub = await box(page, 'sub')
    // Towards the submenu, stopping on row 1.
    const row1 = await box(page, 'i1')
    await glide(page, start, { x: row1.x + row1.width - 10, y: row1.y + 20 }, 6)
    expect(await active(page)).toEqual(['i0'])
    await expect.poll(() => active(page)).toEqual(['i1'])
    // Straight down from row 1 to row 3: off course, so row 3 takes over as the pointer arrives.
    const now = { x: row1.x + row1.width - 10, y: row1.y + 20 }
    await glide(page, now, { x: now.x - 100, y: now.y + 80 }, 4)
    expect(await active(page)).toEqual(['i3'])
    expect(sub.x).toBeGreaterThan(row1.x)
  })

  test('right to left the submenu is on the left, and the diagonal still keeps the first row', async ({ page }) => {
    await open(page, menu(' dir="rtl"'))
    const start = await centre(page, 'i0')
    await page.mouse.move(start.x + 60, start.y)
    await page.mouse.move(start.x, start.y, { steps: 4 })
    const sub = await box(page, 'sub')
    expect(sub.x).toBeLessThan(start.x)
    await glide(page, start, { x: sub.x + sub.width - 20, y: sub.y + 150 }, 12)
    await page.waitForTimeout(400)
    expect(await active(page)).toEqual(['i0'])
  })

  test('keyboard focus is active at once, focus in its controls keeps it, and Escape ends it; touch does nothing', async ({ page }) => {
    await open(page, menu())
    await page.keyboard.press('Tab')
    expect(await active(page)).toEqual(['i0'])
    await page.focus('#s0')
    expect(await active(page)).toEqual(['i0'])
    await page.keyboard.press('Escape')
    expect(await active(page)).toEqual([])
    await page.evaluate(() => document.getElementById('i2')!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' })))
    await page.waitForTimeout(100)
    expect(await active(page)).toEqual([])
  })

  test('a disabled row does nothing, and detach takes a row out of its group', async ({ page }) => {
    await open(page, menu().replace('id="i1"', 'id="i1" aria-disabled="true"'))
    await page.mouse.move(...(Object.values(await centre(page, 'i1')) as [number, number]))
    await page.waitForTimeout(100)
    expect(await active(page)).toEqual([])
    await page.mouse.move(...(Object.values(await centre(page, 'i2')) as [number, number]))
    expect(await active(page)).toEqual(['i2'])
    await page.evaluate(() => (window as unknown as { unbind: () => void }).unbind())
    expect(await clean(page)).toBe(true)
  })
})

test.describe('linger', () => {
  test('expires after its life, once', async ({ page }) => {
    await open(page, `<div class="box" id="m" juice-linger="300"></div>`)
    await expect.poll(() => events(page)).toEqual(['m:expire'])
    expect(await progress(page, 'm', 'life')).toBe(1)
    await page.waitForTimeout(200)
    expect(await events(page)).toEqual(['m:expire'])
  })

  test('pauses on hover and carries on with at least half its life', async ({ page }) => {
    await open(page, `<div class="box" id="m" juice-linger="1000"></div>`)
    await page.waitForTimeout(800)
    const b = await box(page, 'm')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.waitForTimeout(1200)
    expect(await events(page)).toEqual([])
    await page.mouse.move(b.x + 100, b.y + 300)
    await settle(page, 2)
    expect(await progress(page, 'm', 'life')).toBeLessThanOrEqual(0.55)
    await page.waitForTimeout(300)
    expect(await events(page)).toEqual([])
    await expect.poll(() => events(page)).toEqual(['m:expire'])
  })

  test('pauses while focus is inside and while the page is hidden', async ({ page }) => {
    await open(page, `<div class="box" id="m" juice-linger="300"><button id="mb">x</button></div>`)
    await page.focus('#mb')
    await page.waitForTimeout(500)
    expect(await events(page)).toEqual([])
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      ;(document.activeElement as HTMLElement).blur()
    })
    await page.waitForTimeout(500)
    expect(await events(page)).toEqual([])
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(() => events(page)).toEqual(['m:expire'])
  })
})

test.describe('toward', () => {
  test('numbers and text both ways, the direction set before juice:toward', async ({ page }) => {
    await open(
      page,
      `<div id="p" juice-toward="1"></div>`,
      `addEventListener('juice:toward', (event) => window.juiceSecond.events.push('went:' + event.target.getAttribute('data-juice-went') + ':' + event.target.style.getPropertyValue('--juice-toward')))`,
    )
    for (const value of ['2', '10', '3', '3', 'tab-2', 'tab-10', 'tab-9']) {
      await page.evaluate((next) => document.getElementById('p')!.setAttribute('juice-toward', next), value)
      await settle(page, 1)
    }
    // Each event is logged, then the state the page's own listener found when it heard it.
    expect(await events(page)).toEqual([
      'p:toward:1>2',
      'went:next:1',
      'p:toward:2>10',
      'went:next:1',
      'p:toward:10>3',
      'went:back:-1',
      'p:toward:3>tab-2',
      'went:next:1',
      'p:toward:tab-2>tab-10',
      'went:next:1',
      'p:toward:tab-10>tab-9',
      'went:back:-1',
    ])
  })
})

test.describe('quiet', () => {
  const field = (extra = '') =>
    `<form id="form"><input id="f" required pattern="\\d{4}" juice-quiet="200" juice-invalid="probe(nope)"${extra}><button id="go" type="button">go</button></form>`
  // A host that checks the field on every input, as one checking live would.
  const host = `document.getElementById('f').addEventListener('input', (event) => event.target.checkValidity())`

  test('judges the field after the wait, at once on blur and on Enter, from its own validity', async ({ page }) => {
    await open(page, field())
    await page.focus('#f')
    await page.keyboard.type('ab')
    expect(await state(page, 'f', 'typing')).toBe('')
    await expect.poll(() => events(page)).toEqual(['f:quiet:invalid'])
    expect(await state(page, 'f', 'typing')).toBeNull()
    expect(await state(page, 'f', 'verdict')).toBe('invalid')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('1234')
    await page.keyboard.press('Tab')
    expect((await events(page)).at(-1)).toBe('f:quiet:valid')
    expect(await state(page, 'f', 'verdict')).toBe('valid')
    await page.focus('#f')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Enter')
    expect((await events(page)).at(-1)).toBe('f:quiet:invalid')
    await page.evaluate(() => (document.getElementById('form') as HTMLFormElement).reset())
    expect(await state(page, 'f', 'verdict')).toBeNull()
  })

  test('a press anywhere else ends typing at once', async ({ page }) => {
    await open(page, field())
    await page.focus('#f')
    await page.keyboard.type('12')
    await page.evaluate(() => document.getElementById('go')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
    expect(await events(page)).toEqual(['f:quiet:invalid'])
  })

  test('an invalid from the host while typing is held back to the pause, and dropped if the field became valid', async ({ page }) => {
    await open(page, field(), host)
    await page.focus('#f')
    await page.keyboard.type('a')
    expect(await plays(page)).toEqual([])
    await expect.poll(() => plays(page)).toEqual(['f:nope:invalid'])
    await page.keyboard.press('Backspace')
    await page.keyboard.type('1234')
    await expect.poll(() => (events(page))).toContain('f:quiet:valid')
    expect(await plays(page)).toEqual(['f:nope:invalid'])
  })
})

test.describe('patience', () => {
  const busy = (page: Page, value: string) => page.evaluate((next) => document.getElementById('w')!.setAttribute('aria-busy', next), value)

  test('a short wait shows nothing; a long one shows after the role\'s time and stays at least its minimum', async ({ page }) => {
    await open(page, `<div class="box" id="w" juice-patience aria-busy="false"></div>`)
    await busy(page, 'true')
    await page.waitForTimeout(60)
    await busy(page, 'false')
    await page.waitForTimeout(300)
    expect(await state(page, 'w', 'waiting')).toBeNull()
    await busy(page, 'true')
    await page.waitForTimeout(60)
    expect(await state(page, 'w', 'waiting')).toBeNull()
    await expect.poll(() => state(page, 'w', 'waiting')).toBe('')
    await busy(page, 'false')
    await settle(page, 2)
    expect(await state(page, 'w', 'waiting')).toBe('')
    await expect.poll(() => state(page, 'w', 'waiting')).toBeNull()
  })

  test('busy when attached counts from then', async ({ page }) => {
    await open(page, `<div class="box" id="w" juice-patience="min:0" aria-busy="true"></div>`)
    await expect.poll(() => state(page, 'w', 'waiting')).toBe('')
    await busy(page, 'false')
    await settle(page, 2)
    expect(await state(page, 'w', 'waiting')).toBeNull()
  })
})

test.describe('across the six', () => {
  const all = `
    <button class="box" id="h" juice-hold="probe(done)" juice-hold-duration="300">h</button>
    <button class="item" id="t" juice-intent>t</button>
    <div class="box" id="m" juice-linger="2000"></div>
    <div id="p" juice-toward="1"></div>
    <input id="f" juice-quiet>
    <div id="w" juice-patience aria-busy="true"></div>`

  test('under reduced motion each still decides, and hold\'s progress returns at once', async ({ page }) => {
    await open(page, all, 'window.juiceSecond.config({ reducedMotion: "on" })')
    const b = await box(page, 'h')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.waitForTimeout(150)
    await page.mouse.up()
    await settle(page, 1)
    expect(await progress(page, 'h')).toBe(0)
    expect((await events(page)).includes('h:holdcancel')).toBe(true)
    await page.evaluate(() => document.getElementById('p')!.setAttribute('juice-toward', '2'))
    await expect.poll(() => state(page, 'p', 'went')).toBe('next')
    await expect.poll(() => state(page, 'w', 'waiting')).toBe('')
  })

  test('detached mid-use, nothing is left on any element', async ({ page }) => {
    await open(page, all)
    const b = await box(page, 'h')
    await page.mouse.move(b.x + 100, b.y + 50)
    await page.mouse.down()
    await page.focus('#f')
    await page.keyboard.type('x')
    await page.evaluate(() => document.getElementById('p')!.setAttribute('juice-toward', '2'))
    await expect.poll(() => state(page, 'w', 'waiting')).toBe('')
    await page.evaluate(() => (window as unknown as { unbind: () => void }).unbind())
    await page.mouse.up()
    await settle(page, 2)
    expect(await clean(page)).toBe(true)
  })
})
