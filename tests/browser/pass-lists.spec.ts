// The pass-list table in Chromium, Firefox and WebKit, driven by tests/pass-lists/matrix.ts: each check here runs for
// every juice whose cell says "table". Fired juices leave the element as authored, hide and pass clicks through what
// they add, do not pile up, survive their element going and follow their reduced motion class; a blend skips a
// missing juice; attached juices leave nothing, survive their element going and end right under reduced motion; and
// Intent juices give no response on a disabled element. No page error or unhandled rejection anywhere.
import { expect, test, type Page } from '@playwright/test'
import { ANSWERS_THE_PAGE, checks, MATRIX, PEN, TOUCH, type Row } from '../pass-lists/matrix.js'

// How far the pointer travels with the button down, and how long it holds still before letting go, so a release
// throws nothing and every landing is the same.
const DRAG_PX = 40
const STILL_MS = 120
// How long an attached juice is given to come to rest after it is used.
const REST_MS = 400
// The most runs of one juice that can still be settling when it is fired on every frame: each firing doubles the
// pace of those before it.
const SETTLING_RUNS = 6
// config.maxParticles as the library ships it.
const MAX_PARTICLES = 400
// The attached juices' checks each use every one of the eighteen, twice for reduced motion.
const LONG_TEST_MS = 120000

// Whether a row's cell for a column is checked by this table.
const inTable = (row: Row, column: number) => checks(row.cells[column]!).includes('table')
const FIRED = MATRIX.filter((row) => row.layer == 'feedback')
const ATTACHED = MATRIX.filter((row) => row.layer != 'feedback')

// Opens the fixture page once the library is on the window, collecting page errors for the test to check.
async function open(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto('/fixtures/pass-lists.html')
  await page.waitForSelector('body[data-ready]')
  return errors
}

// Every error the page raised, unhandled rejections included.
async function problems(page: Page, errors: string[]): Promise<string[]> {
  return [...errors, ...(await page.evaluate(() => window.juicePass.rejections))]
}

// Uses an element as a hand would: comes in from the left, presses, drags along, holds still, lets go and leaves;
// a field is typed in too. A step that cannot happen on a disabled element is left out.
async function use(page: Page, id: string, { removeMidway = false } = {}): Promise<void> {
  // The juice has just attached: give the page two frames to lay out and settle before the hand arrives, and end
  // whatever the last element's press left behind with a click on the empty corner of the page.
  await page.evaluate(() => window.juicePass.frames(2))
  await page.mouse.click(1, 1)
  const b = await page.evaluate((target) => window.juicePass.boxOf(target), id)
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.mouse.move(Math.max(1, b.x - 30), y)
  await page.mouse.move(x, y, { steps: 4 })
  await page.mouse.down()
  await page.mouse.move(x + DRAG_PX, y, { steps: 6 })
  if (removeMidway) await page.evaluate(() => document.getElementById('el')?.remove())
  await page.waitForTimeout(STILL_MS)
  await page.mouse.up()
  if (!removeMidway && (await page.evaluate(() => document.activeElement?.tagName == 'INPUT'))) await page.keyboard.type('a')
  await page.mouse.move(x + b.width * 2, y + b.height * 2, { steps: 4 })
}

test('every fired juice leaves the element as authored, and what it adds is hidden from readers and lets clicks through', async ({ page }) => {
  const errors = await open(page)
  for (const row of FIRED) {
    const result = await page.evaluate((name) => window.juicePass.firedLeaves(name), row.juice)
    if (inTable(row, 0)) expect.soft(result.after, `${row.juice} leaves the element, the screen and the body as they were`).toEqual(result.before)
    expect.soft(result.left, `${row.juice} leaves no animation`).toBe(0)
    for (const added of result.added) {
      expect.soft(added.hidden, `${row.juice}: its ${added.node} is hidden from readers`).toBe(true)
      expect.soft(added.unclickable, `${row.juice}: its ${added.node} lets clicks through`).toBe(true)
    }
  }
  expect(await problems(page, errors)).toEqual([])
})

test('fifty firings of every fired juice in a second leave a handful of runs, and nothing afterwards', async ({ page }) => {
  const errors = await open(page)
  for (const row of FIRED.filter((r) => inTable(r, 6))) {
    const result = await page.evaluate((name) => window.juicePass.firedFifty(name), row.juice)
    expect.soft(result.during.animations, `${row.juice}: animations still settling`).toBeLessThanOrEqual(result.one.animations * SETTLING_RUNS)
    expect.soft(result.during.particles, `${row.juice}: particles within the cap`).toBeLessThanOrEqual(MAX_PARTICLES)
    expect.soft(result.gone, `${row.juice}: nothing once the last run ends`).toBe(true)
  }
  expect(await problems(page, errors)).toEqual([])
})

test('every fired juice raises nothing when its element is removed mid-play, and a blend skips a missing juice', async ({ page }) => {
  const errors = await open(page)
  for (const row of FIRED.filter((r) => inTable(r, 2))) await page.evaluate((name) => window.juicePass.firedRemoved(name), row.juice)
  expect(await page.evaluate(() => window.juicePass.missingInBlend())).toBe(1)
  expect(await problems(page, errors)).toEqual([])
})

test('under reduced motion a skip juice makes no animation and every other one plays', async ({ page }) => {
  const errors = await open(page)
  for (const row of FIRED.filter((r) => inTable(r, 3))) {
    const [motion, result] = await page.evaluate(
      async (name) => [window.juicePass.classOf(name), await window.juicePass.firedReduced(name)] as const,
      row.juice,
    )
    if (motion == 'skip') {
      expect.soft(result.played, `${row.juice} is skipped`).toBe(false)
      expect.soft(result.animations, `${row.juice} makes no animation`).toBe(0)
    } else expect.soft(result.played, `${row.juice} (${motion}) plays`).toBe(true)
  }
  expect(await problems(page, errors)).toEqual([])
})

test('every attached juice, attached, used and detached, leaves its element as it was', async ({ page }) => {
  test.setTimeout(LONG_TEST_MS)
  const errors = await open(page)
  for (const row of ATTACHED) {
    const at = await page.evaluate((name) => window.juicePass.setup(name), row.juice)
    const before = await page.evaluate(() => window.juicePass.stageNow())
    await page.evaluate((name) => window.juicePass.attachIt(name), row.juice)
    await use(page, at)
    await page.evaluate((name) => window.juicePass.poke(name), row.juice)
    await page.evaluate((ms) => window.juicePass.wait(ms), REST_MS)
    await page.evaluate(() => window.juicePass.detachIt())
    await page.evaluate(() => window.juicePass.frames(2))
    expect.soft(await page.evaluate(() => window.juicePass.stageNow()), `${row.juice} leaves its element as it was`).toEqual(before)
  }
  expect(await problems(page, errors)).toEqual([])
})

test('every attached juice raises nothing when its element is removed while it works', async ({ page }) => {
  test.setTimeout(LONG_TEST_MS)
  const errors = await open(page)
  for (const row of ATTACHED) {
    const at = await page.evaluate((name) => window.juicePass.setup(name), row.juice)
    await page.evaluate((name) => window.juicePass.attachIt(name), row.juice)
    await use(page, at, { removeMidway: true })
    await page.evaluate(() => window.juicePass.frames(4))
    await page.evaluate(() => window.juicePass.detachIt())
  }
  expect(await problems(page, errors)).toEqual([])
})

test('every attached juice ends in the right state under reduced motion', async ({ page }) => {
  test.setTimeout(LONG_TEST_MS)
  const errors = await open(page)
  // The stage after the juice is used and given time to rest, with motion reduced or not.
  const ending = async (name: string, reduced: boolean) => {
    await page.evaluate((on) => window.juicePass.config({ reducedMotion: on ? 'on' : 'off' }), reduced)
    const at = await page.evaluate((juice) => window.juicePass.setup(juice), name)
    const before = await page.evaluate(() => window.juicePass.stageNow(true))
    await page.evaluate((juice) => window.juicePass.attachIt(juice), name)
    await use(page, at)
    await page.evaluate((juice) => window.juicePass.poke(juice), name)
    await page.evaluate((ms) => window.juicePass.wait(ms), REST_MS)
    const after = await page.evaluate(() => window.juicePass.stageNow(true))
    await page.evaluate(() => window.juicePass.detachIt())
    return { before, after }
  }
  for (const row of ATTACHED.filter((r) => inTable(r, r.layer == 'motion' ? 7 : 5))) {
    const reducedClass = await page.evaluate((name) => window.juicePass.classOf(name), row.juice)
    const full = await ending(row.juice, false)
    const reduced = await ending(row.juice, true)
    if (reducedClass == 'off') expect.soft(reduced.after, `${row.juice} does not attach`).toEqual(reduced.before)
    else expect.soft(reduced.after, `${row.juice} (${reducedClass}) ends where full motion does`).toEqual(full.after)
  }
  await page.evaluate(() => window.juicePass.config({ reducedMotion: 'off' }))
  expect(await problems(page, errors)).toEqual([])
})

test('every Intent juice gives no response on a disabled element', async ({ page }) => {
  test.setTimeout(LONG_TEST_MS)
  const errors = await open(page)
  for (const row of ATTACHED.filter((r) => r.layer == 'intent' && !ANSWERS_THE_PAGE.includes(r.juice))) {
    const at = await page.evaluate((name) => window.juicePass.setup(name, true), row.juice)
    await page.evaluate((name) => window.juicePass.attachIt(name), row.juice)
    await page.evaluate(() => window.juicePass.frames(2))
    const before = await page.evaluate(() => window.juicePass.stageNow())
    await use(page, at)
    await page.evaluate((ms) => window.juicePass.wait(ms), REST_MS)
    const after = await page.evaluate(() => window.juicePass.stageNow())
    const heard = await page.evaluate(() => [...window.juicePass.events])
    await page.evaluate(() => window.juicePass.detachIt())
    expect.soft(after, `${row.juice} writes nothing on a disabled element`).toEqual(before)
    expect.soft(heard, `${row.juice} emits nothing on a disabled element`).toEqual([])
  }
  expect(await problems(page, errors)).toEqual([])
})

// What a dispatched hand of one pointer type draws from a juice: the events it emits, and every state attribute and
// inline property it writes on any frame. A list is reordered down the page, so there the hand drags down.
async function answer(page: Page, name: string, pointerType: string): Promise<{ events: string[]; seen: string[] }> {
  const at = await page.evaluate((juice) => window.juicePass.setup(juice), name)
  await page.evaluate((juice) => window.juicePass.attachIt(juice), name)
  await page.evaluate(() => window.juicePass.frames(2))
  const result = await page.evaluate(([id, type, juice]) => window.juicePass.hand(id!, type!, juice == 'reorder'), [at, pointerType, name])
  await page.evaluate(() => window.juicePass.detachIt())
  return result
}

// The Intent juices whose first cell names a check of the table's.
const handed = (check: typeof PEN) => ATTACHED.filter((row) => checks(row.cells[0]!).includes(check))

test('every Intent juice a pen can reach answers a pen as it answers a mouse', async ({ page }) => {
  test.setTimeout(LONG_TEST_MS)
  const errors = await open(page)
  for (const row of handed(PEN)) {
    const mouse = await answer(page, row.juice, 'mouse')
    const pen = await answer(page, row.juice, 'pen')
    expect.soft(mouse.events.length + mouse.seen.length, `${row.juice} answers the mouse at all`).toBeGreaterThan(0)
    expect.soft(pen, `${row.juice} answers a pen as a mouse`).toEqual(mouse)
  }
  expect(await problems(page, errors)).toEqual([])
})

test('press and quiet answer a touch as they answer a mouse', async ({ page }) => {
  const errors = await open(page)
  for (const row of handed(TOUCH)) {
    const mouse = await answer(page, row.juice, 'mouse')
    const touch = await answer(page, row.juice, 'touch')
    expect.soft(mouse.events.length + mouse.seen.length, `${row.juice} answers the mouse at all`).toBeGreaterThan(0)
    expect.soft(touch, `${row.juice} answers a touch as a mouse`).toEqual(mouse)
  }
  expect(await problems(page, errors)).toEqual([])
})

test('near is 1 while its element has keyboard focus', async ({ page }) => {
  const errors = await open(page)
  await page.evaluate(() => {
    window.juicePass.setup('near')
    document.getElementById('el')!.tabIndex = 0
    window.juicePass.attachIt('near')
  })
  await page.keyboard.press('Tab')
  await page.evaluate(() => window.juicePass.frames(2))
  const near = () => page.evaluate(() => document.getElementById('el')!.style.getPropertyValue('--juice-near'))
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('el')
  expect(await near()).toBe('1')
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.evaluate(() => window.juicePass.frames(2))
  expect(await near()).not.toBe('1')
  await page.evaluate(() => window.juicePass.detachIt())
  expect(await problems(page, errors)).toEqual([])
})
