// The tuning panel in Chromium, Firefox and WebKit: it opens and closes leaving nothing behind, what is tuned reaches the
// next press and click (a blend written bare and given arguments), Copy and Reset, the checker staying quiet, and Tab
// reaching every control.
import { expect, test, type Page } from '@playwright/test'

// The press role's return from a press, sampled this long after letting go, ms.
const RELEASE_SAMPLE_MS = 150
const PRESSED_HOLD_MS = 400
// How long a pad's droplet is given to travel, ms.
const DROP_TRAVEL_MS = 1200
// How soon after a click on a pad, under reduced motion, its droplet must already be in place, ms.
const STILL_CHECK_MS = 120
const FAST = '50'
const SLOW = '1500'

// Opens the fixture, collecting page errors and development warnings for the check after each test.
async function open(page: Page): Promise<void> {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() == 'warning' && message.text().startsWith('[juicejs]') && problems.push(message.text()))
  ;(page as Page & { problems?: string[] }).problems = problems
  await page.goto('/fixtures/tune.html')
  await page.waitForSelector('body[data-ready]', { state: 'attached' })
}

// Opens the panel and keeps its close on the window.
const openPanel = (page: Page) =>
  page.evaluate(() => {
    window.closeTune = window.tuneFixture.tune()
  })
const closePanel = (page: Page) => page.evaluate(() => window.closeTune!())
// Every play so far as "id:amount:x:y", leaving out the panel's own sample.
const plays = async (page: Page) => (await everyPlay(page)).filter((play) => !play.startsWith('sample:'))
// The plays on the panel's sample.
const samplePlays = async (page: Page) => (await everyPlay(page)).filter((play) => play.startsWith('sample:'))
const everyPlay = (page: Page) => page.evaluate(() => window.tuneFixture.plays.map(({ id, amount, x, y }) => `${id}:${amount}:${x}:${y}`))
// Shows a blend's card by pressing its chip, which also plays it on the sample.
const choose = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
// A control in the panel by its label.
const control = (page: Page, label: string) => page.getByLabel(label, { exact: true })
const setNumber = (page: Page, label: string, value: string) => control(page, label).fill(value)

test.afterEach(({ page }) => {
  expect((page as Page & { problems?: string[] }).problems ?? []).toEqual([])
})

test('opens and closes with nothing left behind', async ({ page }) => {
  await open(page)
  const before = await page.evaluate(() => {
    // Keeps a list of the listeners added and not yet removed from now on.
    const entries: [EventTarget, string, unknown][] = []
    const add = EventTarget.prototype.addEventListener
    const remove = EventTarget.prototype.removeEventListener
    EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, fn: any, ...rest: any[]) {
      entries.push([this, type, fn])
      return add.call(this, type, fn, ...rest)
    } as typeof add
    EventTarget.prototype.removeEventListener = function (this: EventTarget, type: string, fn: any, ...rest: any[]) {
      const at = entries.findIndex(([target, name, listener]) => target === this && name === type && listener === fn)
      if (at >= 0) entries.splice(at, 1)
      return remove.call(this, type, fn, ...rest)
    } as typeof remove
    ;(window as unknown as { liveListeners: () => number }).liveListeners = () => entries.length
    return { children: document.body.children.length, html: document.body.innerHTML, listeners: entries.length }
  })
  await openPanel(page)
  expect(await page.locator('[data-tune-panel]').count()).toBe(1)
  expect(await page.evaluate(() => (window as unknown as { liveListeners: () => number }).liveListeners())).toBeGreaterThan(before.listeners)
  await closePanel(page)
  expect(await page.locator('[data-tune-panel]').count()).toBe(0)
  expect(await page.evaluate(() => document.body.children.length)).toBe(before.children)
  expect(await page.evaluate(() => document.body.innerHTML)).toBe(before.html)
  expect(await page.evaluate(() => (window as unknown as { liveListeners: () => number }).liveListeners())).toBe(before.listeners)
})

test('a second tune() returns the first close, and one panel is on the page', async ({ page }) => {
  await open(page)
  const same = await page.evaluate(() => {
    const first = window.tuneFixture.tune()
    const second = window.tuneFixture.tune()
    window.closeTune = first
    return first === second
  })
  expect(same).toBe(true)
  expect(await page.locator('[data-tune-panel]').count()).toBe(1)
  await closePanel(page)
  expect(await page.locator('[data-tune-panel]').count()).toBe(0)
})

test('a press change reaches the next press', async ({ page }) => {
  await open(page)
  await openPanel(page)

  // Presses the button, lets go, and reads how far back up it has come a moment later.
  const comeBack = async () => {
    await page.locator('#pressed').hover()
    await page.mouse.down()
    await page.waitForTimeout(PRESSED_HOLD_MS)
    await page.mouse.up()
    await page.waitForTimeout(RELEASE_SAMPLE_MS)
    // Back at full size the writer takes the property off, which reads as none.
    return page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#pressed')!).scale) || 1)
  }
  await setNumber(page, 'press response, number', SLOW)
  await setNumber(page, 'press bounce, number', '0')
  const slow = await comeBack()
  await setNumber(page, 'press response, number', FAST)
  await page.waitForTimeout(PRESSED_HOLD_MS)
  const fast = await comeBack()
  expect(slow).toBeLessThan(0.985)
  expect(fast).toBeGreaterThan(0.995)
  await closePanel(page)
})

test('a tap change reaches the next click, bare and given arguments, and stays after closing', async ({ page }) => {
  await open(page)
  await page.click('#bare')
  await page.click('#args')
  expect(await plays(page)).toEqual(['bare:1:0:0', 'args:2:-16:0'])

  await openPanel(page)
  await setNumber(page, 'tap probe amount, number', '3')
  await choose(page, 'enter')
  await setNumber(page, 'enter probe amount, number', '7')
  await page.click('#bare')
  await page.click('#args')
  expect((await plays(page)).slice(2)).toEqual(['bare:3:0:0', 'args:7:-16:0'])

  await closePanel(page)
  await page.click('#bare')
  expect((await plays(page)).slice(4)).toEqual(['bare:3:0:0'])
})

// The pad of a spring role.
const padOf = (page: Page, role: string) => page.getByRole('button', { name: new RegExp(`^${role} spring`) })
const feelOf = (page: Page, role: string) => page.evaluate((name) => (window.tuneFixture.feel() as unknown as Record<string, { response: number; bounce: number }>)[name]!, role)

test('a click on a pad sets the role at that point, Copy shows it and the droplet travels there', async ({ page }) => {
  await open(page)
  await openPanel(page)
  const pad = padOf(page, 'press')
  const box = (await pad.boundingBox())!
  await pad.click({ position: { x: box.width * 0.5, y: box.height * 0.5 } })
  const spring = await feelOf(page, 'press')
  expect(spring.response).toBeGreaterThan(760)
  expect(spring.response).toBeLessThan(790)
  expect(spring.bounce).toBeGreaterThan(0.43)
  expect(spring.bounce).toBeLessThan(0.47)
  await expect(control(page, 'press response, number')).toHaveValue(String(spring.response))
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByLabel('Setup code')).toHaveValue(new RegExp(`press: \\{ response: ${spring.response}, bounce: ${String(spring.bounce).replace('.', '\\.')} \\}`))
  await page.waitForTimeout(DROP_TRAVEL_MS)
  const dropAt = await page.evaluate(() => {
    const drop = document.querySelector('[data-tune-panel]')!.shadowRoot!.querySelector('.pad .drop')!
    return parseFloat(getComputedStyle(drop).translate)
  })
  expect(dropAt).toBeGreaterThan(box.width * 0.25)
  await closePanel(page)
})

test('arrow keys on a pad nudge the spring by 20 ms and 0.03', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await padOf(page, 'press').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  expect(await feelOf(page, 'press')).toEqual({ response: 371, bounce: 0.39 })
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowDown')
  expect(await feelOf(page, 'press')).toEqual({ response: 351, bounce: 0.36 })
  await closePanel(page)
})

test('a close called again after another panel opened leaves that panel alone', async ({ page }) => {
  await open(page)
  const first = await page.evaluate(() => {
    const close = window.tuneFixture.tune()
    close()
    ;(window as unknown as { firstClose: () => void }).firstClose = close
    return document.querySelectorAll('[data-tune-panel]').length
  })
  expect(first).toBe(0)
  await openPanel(page)
  await page.evaluate(() => (window as unknown as { firstClose: () => void }).firstClose())
  expect(await page.locator('[data-tune-panel]').count()).toBe(1)
  await page.evaluate(() => window.tuneFixture.tune())
  expect(await page.locator('[data-tune-panel]').count()).toBe(1)
  await closePanel(page)
})

test('a duration set to a time role starts from that role when switched to milliseconds', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await choose(page, 'slow')
  await control(page, 'slow probe duration, unit').selectOption('ms')
  await expect(control(page, 'slow probe duration, number')).toHaveValue('720')
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByLabel('Setup code')).toHaveValue(/duration: 720/)
  await closePanel(page)
})

test('a juice held twice by a blend has a label for each', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await choose(page, 'twice')
  await expect(control(page, 'twice, probe 1, amount, number')).toHaveValue('1')
  await expect(control(page, 'twice, probe 2, amount, number')).toHaveValue('5')
  await setNumber(page, 'twice, probe 2, amount, number', '9')
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByLabel('Setup code')).toHaveValue(/amount: 1 \},\n\s+\{ type: 'probe', amount: 9 \}/)
  await closePanel(page)
})

test('a blend defined after the panel opened is listed once the pointer comes to it, and plays', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await page.evaluate(() => window.tuneFixture.define('late', [{ type: 'probe', amount: 4 }]))
  await expect(page.getByRole('button', { name: 'late', exact: true })).toHaveCount(0)
  await page.locator('[data-tune-panel]').hover()
  await expect(page.getByRole('button', { name: 'late', exact: true })).toHaveCount(1)
  await choose(page, 'late')
  await page.getByRole('button', { name: 'Play late' }).click()
  expect(await samplePlays(page)).toEqual(['sample:4:0:0', 'sample:4:0:0'])
  await closePanel(page)
})

test('Play runs a blend on its own sample', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await page.getByRole('button', { name: 'Play tap' }).click()
  expect(await samplePlays(page)).toEqual(['sample:1:0:0'])
  await choose(page, 'twice')
  expect(await samplePlays(page)).toHaveLength(3)
  await closePanel(page)
})

test('Copy writes the setup code for what changed, and Reset puts it back', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByLabel('Setup code')).toHaveValue('Nothing changed yet.')

  await setNumber(page, 'press response, number', '400')
  await setNumber(page, 'tap probe amount, number', '3')
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByLabel('Setup code')).toHaveValue(
    [
      "import { define, feel } from '@interactive-63/juicejs'",
      '',
      'feel({',
      '  press: { response: 400, bounce: 0.36 },',
      '})',
      '',
      'define({',
      '  tap: [',
      "    { type: 'probe', amount: 3 },",
      '  ],',
      '})',
    ].join('\n'),
  )

  await page.getByRole('button', { name: 'Reset' }).click()
  expect(await page.evaluate(() => window.tuneFixture.feel().press)).toEqual({ response: 331, bounce: 0.36 })
  await page.click('#bare')
  expect(await plays(page)).toEqual(['bare:1:0:0'])
  await expect(page.getByLabel('Setup code')).toHaveValue('Nothing changed yet.')
  await closePanel(page)
})

test('Copy puts the code on the clipboard where the browser allows it', async ({ page, browserName, context }) => {
  test.skip(browserName != 'chromium', 'Only Chromium can be given clipboard permission by name.')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  await openPanel(page)
  await setNumber(page, 'quick, number', '200')
  await page.getByRole('button', { name: 'Copy as setup code' }).click()
  await expect(page.getByRole('status')).toHaveText('Copied. Paste it into your setup file.')
  const code = await page.getByLabel('Setup code').inputValue()
  // Windows hands lines back with their own line ends.
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(code)
  await closePanel(page)
})

test('a juice the page has not registered says so in place of its controls', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await choose(page, 'ghost')
  // Pressing the chip plays the blend, and the library says once that the juice it names is not registered.
  const problems = (page as Page & { problems?: string[] }).problems!
  expect(problems).toEqual(['[juicejs] No juice named "unregistered" is registered, so it is skipped.'])
  problems.length = 0
  await expect(page.getByRole('region', { name: 'ghost' })).toContainText('unregistered is not registered on this page')
  await closePanel(page)
})

test('Escape collapses the panel to a tab, and the tab opens it again', async ({ page }) => {
  await open(page)
  await openPanel(page)
  await control(page, 'quick, number').focus()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-tune-panel]')).toHaveAttribute('data-collapsed', '')
  await expect(page.getByRole('button', { name: 'Tune' })).toBeFocused()
  await page.getByRole('button', { name: 'Tune' }).click()
  await expect(page.locator('[data-tune-panel]')).not.toHaveAttribute('data-collapsed', '')
  await closePanel(page)
})

test('under reduced motion the panel sets itself still and the droplet is set in place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await openPanel(page)
  await expect(page.locator('[data-tune-panel]')).toHaveAttribute('data-still', '')
  const pad = padOf(page, 'press')
  const box = (await pad.boundingBox())!
  await pad.click({ position: { x: box.width * 0.9, y: box.height * 0.5 } })
  // Set in place, not travelling: the droplet is already at its end a moment later, far sooner than the spring takes.
  await page.waitForTimeout(STILL_CHECK_MS)
  const dropAt = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-tune-panel]')!.shadowRoot!.querySelector('.pad .drop')!).translate))
  expect(dropAt).toBeGreaterThan(box.width * 0.6)
  await closePanel(page)
})

test('the checker reports nothing with the panel open', async ({ page }) => {
  await open(page)
  const before = await page.evaluate(() => window.tuneFixture.inspect().length)
  await openPanel(page)
  await setNumber(page, 'tap probe amount, number', '3')
  expect(await page.evaluate(() => window.tuneFixture.inspect().length)).toBe(before)
  expect(before).toBe(0)
  await closePanel(page)
})

test('Tab reaches every control, in reading order', async ({ page }) => {
  await open(page)
  await openPanel(page)
  const expected = await page.evaluate(() => {
    const root = document.querySelector('[data-tune-panel]')!.shadowRoot!
    // What a closed foldout holds is out of reach, though some engines still give it a box.
    const folded = (el: HTMLElement) => {
      const foldout = el.closest('details')
      return !!foldout && !foldout.open && !(el.tagName == 'SUMMARY' && el.parentElement == foldout)
    }
    const controls = [...root.querySelectorAll<HTMLElement>('input, button, select, textarea, summary')].filter(
      (el) => !(el as HTMLInputElement).disabled && el.getClientRects().length > 0 && !folded(el),
    )
    ;(window as unknown as { controls: HTMLElement[] }).controls = controls
    controls[0]!.focus()
    return controls.length
  })
  expect(expected).toBeGreaterThan(30)
  for (let i = 0; i < expected; i++) {
    const at = await page.evaluate(() => {
      const active = document.querySelector('[data-tune-panel]')!.shadowRoot!.activeElement
      return (window as unknown as { controls: Element[] }).controls.indexOf(active!)
    })
    expect(at, `control ${i}: ${await page.evaluate((n) => (window as unknown as { controls: HTMLElement[] }).controls[n]!.outerHTML.slice(0, 120), i)}`).toBe(i)
    await page.keyboard.press('Tab')
  }
  await closePanel(page)
})
