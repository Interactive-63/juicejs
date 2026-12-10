// Juice Box in Chromium, Firefox and WebKit, on the plain page: each element gets its entry's attributes and its
// juice answers, an element's own attribute is kept, juice-off on an ancestor silences it, a button added later is
// picked up, and the undo leaves the page's markup as it was served.
import { expect, test, type Page } from '@playwright/test'

const BOX_TOLERANCE_PX = 1.5
// Long enough for a spring on a feel role to land.
const LANDED_MS = 1500

// Opens the Box page once it is ready, collecting page errors for the test to check.
async function open(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto('/box.html')
  await page.waitForSelector('body[data-ready]')
  return errors
}

// Resolves after the given number of animation frames, in the page.
const frames = (page: Page, count: number) =>
  page.evaluate((n) => new Promise<void>((resolve) => {
    const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  }), count)

// An element's box as [left, top, width, height].
const boxOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const { left, top, width, height } = document.querySelector(s)!.getBoundingClientRect()
    return [left, top, width, height]
  }, selector)

test("each element gets its entry's attributes", async ({ page }) => {
  const errors = await open(page)
  const attributes = await page.evaluate(() =>
    Object.fromEntries(
      ['#plain', '#send', '#name', '#details', '#dialog', '#progress'].map((s) => [
        s,
        Object.fromEntries([...document.querySelector(s)!.attributes].filter((a) => a.name.startsWith('data-juice-') && a.name != 'data-juice-pressed').map((a) => [a.name, a.value])),
      ]),
    ),
  )
  expect(attributes).toEqual({
    '#plain': { 'data-juice-press': '', 'data-juice-click': 'tap' },
    '#send': { 'data-juice-press': '', 'data-juice-click': 'tap' },
    '#name': { 'data-juice-invalid': 'nope' },
    '#details': { 'data-juice-open': '' },
    '#dialog': { 'data-juice-open': '' },
    '#progress': { 'data-juice-smooth': 'from:value' },
  })
  expect(errors).toEqual([])
})

test('the button presses down and its click taps', async ({ page }) => {
  const errors = await open(page)
  const [x, y, w, h] = await boxOf(page, '#plain')
  await page.mouse.move(x! + w! / 2, y! + h! / 2)
  await page.mouse.down()
  await frames(page, 10)
  const pressed = await page.evaluate(() => {
    const el = document.querySelector('#plain')!
    return { state: el.hasAttribute('data-juice-pressed'), scale: getComputedStyle(el).scale }
  })
  await page.mouse.up()
  const tapped = await page.evaluate(() => document.querySelector('#plain')!.getAnimations().length)
  expect(pressed.state).toBe(true)
  expect(Number(pressed.scale.split(' ')[0])).toBeLessThan(1)
  expect(tapped).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('the details opens over time on its spring', async ({ page }) => {
  const errors = await open(page)
  const closed = (await boxOf(page, '#details'))[3]!
  await page.click('#details summary')
  await frames(page, 3)
  const midway = (await boxOf(page, '#details'))[3]!
  await page.waitForTimeout(LANDED_MS)
  const landed = await page.evaluate(() => ({ open: (document.querySelector('#details') as HTMLDetailsElement).open, height: document.querySelector('#details')!.getBoundingClientRect().height, style: document.querySelector('#details')!.getAttribute('style') }))
  expect(midway).toBeGreaterThan(closed)
  expect(midway).toBeLessThan(landed.height)
  expect(landed.open).toBe(true)
  expect(landed.style).toBeNull()
  expect(errors).toEqual([])
})

test("the dialog starts at its button's box and lands on its own", async ({ page }) => {
  const errors = await open(page)
  // Records the dialog's box when it opens, after the juice's own watcher has drawn it.
  await page.evaluate(() => {
    const dialog = document.querySelector('#dialog')!
    new MutationObserver(() => {
      const { left, top, width, height } = dialog.getBoundingClientRect()
      ;(window as unknown as { started: number[] }).started = [left, top, width, height]
    }).observe(dialog, { attributeFilter: ['open'] })
  })
  const button = await boxOf(page, '#open-dialog')
  await page.click('#open-dialog')
  const started = await page.evaluate(() => (window as unknown as { started: number[] }).started)
  await page.waitForTimeout(LANDED_MS)
  const landed = await page.evaluate(() => ({ style: document.querySelector('#dialog')!.getAttribute('style'), box: document.querySelector('#dialog')!.getBoundingClientRect().toJSON() }))
  started.forEach((side, i) => expect.soft(Math.abs(side - button[i]!), `side ${i}: ${side} against ${button[i]}`).toBeLessThanOrEqual(BOX_TOLERANCE_PX))
  expect(landed.box.width).toBeGreaterThan(button[2]!)
  // At rest the writer has taken its properties off; an empty style attribute holds nothing.
  expect(landed.style ?? '').toBe('')
  expect(errors).toEqual([])
})

test('the invalid field shakes when the form is sent empty', async ({ page }) => {
  const errors = await open(page)
  await page.click('#send')
  const shaking = await page.evaluate(() => document.querySelector('#name')!.getAnimations().length)
  expect(shaking).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('the progress bar moves to its new value over time', async ({ page }) => {
  const errors = await open(page)
  await page.click('#advance')
  await frames(page, 4)
  const midway = await page.evaluate(() => (document.querySelector('#progress') as HTMLProgressElement).value)
  await page.waitForTimeout(LANDED_MS)
  const landed = await page.evaluate(() => (document.querySelector('#progress') as HTMLProgressElement).value)
  expect(midway).toBeGreaterThan(10)
  expect(midway).toBeLessThan(40)
  expect(landed).toBeCloseTo(40, 1)
  expect(errors).toEqual([])
})

test('an element with its own attribute keeps it, and juice-off on an ancestor gives no response', async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(async () => {
    const { undo, box } = window.juiceBox
    undo()
    const plain = document.querySelector('#plain')!
    plain.setAttribute('juice-click', 'shake')
    box()
    const own = { short: plain.getAttribute('juice-click'), long: plain.getAttribute('data-juice-click') }
    plain.parentElement!.setAttribute('juice-off', '')
    await new Promise((resolve) => requestAnimationFrame(resolve))
    ;(plain as HTMLElement).click()
    return { own, animations: plain.getAnimations().length }
  })
  expect(result.own).toEqual({ short: 'shake', long: null })
  expect(result.animations).toBe(0)
  const [x, y, w, h] = await boxOf(page, '#plain')
  await page.mouse.move(x! + w! / 2, y! + h! / 2)
  await page.mouse.down()
  await frames(page, 6)
  expect(await page.evaluate(() => document.querySelector('#plain')!.hasAttribute('data-juice-pressed'))).toBe(false)
  await page.mouse.up()
  expect(errors).toEqual([])
})

test('a button added later is picked up and taps', async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(async () => {
    const later = Object.assign(document.createElement('button'), { textContent: 'Later' })
    document.querySelector('section')!.append(later)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    later.click()
    return { press: later.getAttribute('data-juice-press'), click: later.getAttribute('data-juice-click'), animations: later.getAnimations().length }
  })
  expect(result).toEqual({ press: '', click: 'tap', animations: 1 })
  expect(errors).toEqual([])
})

test("the undo leaves the page's markup as it was served", async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(async () => {
    // Every element in the body as its tag and attributes, the page's own ready mark left out.
    const markup = (body: HTMLElement) =>
      [...body.querySelectorAll('*')].map((el) => `${el.tagName} ${[...el.attributes].map((a) => `${a.name}=${a.value}`).sort().join(' ')}`)
    const served = new DOMParser().parseFromString(await (await fetch('/box.html')).text(), 'text/html')
    window.juiceBox.undo()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return { now: markup(document.body), served: markup(served.body) }
  })
  expect(result.now).toEqual(result.served)
  expect(errors).toEqual([])
})
