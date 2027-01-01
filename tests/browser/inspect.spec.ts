// The checker in Chromium, Firefox and WebKit: it finds every planted mistake on its page and says what is wrong, says
// nothing about the same things written well, and raises no false alarm on the playground's own pages.
import { expect, test, type Page } from '@playwright/test'

// The dev entry as the dev server gives it to the pages, so it shares their registered juices.
const DEV = `/@fs${new URL('../../src/dev/index.ts', import.meta.url).pathname}`

// Runs the checker on a page, giving each problem's element and message.
const check = (page: Page, root?: string) =>
  page.evaluate(
    async ([url, selector]) => {
      const { inspect } = await import(/* @vite-ignore */ url!)
      const problems: { el: Element; message: string }[] = inspect(selector ? document.querySelector(selector)! : document)
      return problems.map(({ el, message }) => [el.id, message])
    },
    [DEV, root],
  )

// What each planted mistake is told. The wording is what its author reads, so it is held exactly.
const PLANTED: Record<string, string> = {
  slip: 'juice-clik: this is not a juice attribute, so it does nothing. Did you mean juice-click?',
  'slip-long': 'data-juice-prss: this is not a juice attribute, so it does nothing. Did you mean data-juice-press?',
  unregistered: 'juice-travel: travel is not registered, so it does nothing. Add use(travel) from @interactive-63/juicejs/motion.',
  group: 'juice-click: fade is not registered, so it is skipped. Add use(...appearance) from @interactive-63/juicejs/feedback.',
  unreadable: 'juice-click: "pop(0.2" cannot be read, so it plays nothing.',
  nothing: 'juice-click: there is no juice or blend called "wibble". Did you mean "wiggle"?',
  undefined: 'juice-click: the blend celebrate is not defined, so it plays nothing. Add define(blends), with blends from @interactive-63/juicejs/feedback.',
  setting: 'juice-click: pop has no setting called "ammount". Did you mean "amount"?',
  'blend-setting': 'juice-click: pop, shake has no setting called "ammount". Did you mean "amount"?',
  argument: 'juice-drag: drag has no setting called "finnish". Did you mean "finish"?',
  target: 'juice-click: the target "#nowhere" matches nothing on the page.',
  played: 'juice-pop: pop needs something to play it, such as click: juice-click="pop".',
  stays: 'juice-click: press stays on an element, so it cannot be played. Write it as its own attribute.',
}

test('finds each planted mistake and says what is wrong', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => message.type() == 'warning' && message.text().startsWith('[juicejs]') && warnings.push(message.text()))
  await page.goto('/fixtures/inspect.html')
  await page.waitForSelector('body[data-ready]')
  expect(Object.fromEntries(await check(page, '#wrong'))).toEqual(PLANTED)
  for (const message of Object.values(PLANTED)) expect(warnings.some((warning) => warning.includes(message)), message).toBe(true)
})

test('says nothing about the same things written well', async ({ page }) => {
  await page.goto('/fixtures/inspect.html')
  await page.waitForSelector('body[data-ready]')
  expect(await check(page, '#right')).toEqual([])
})

for (const url of ['/', '/box.html', '/fixtures/pass-lists.html']) {
  test(`raises no false alarm on ${url}`, async ({ page }) => {
    await page.goto(url)
    await page.waitForLoadState('load')
    expect(await check(page)).toEqual([])
  })
}

test('the one-script build binds the page, leaves plain elements alone, and puts every function on window.juice', async ({ page }) => {
  await page.goto('/fixtures/script.html')
  await page.waitForFunction(() => 'juice' in window)
  await page.click('#juiced')
  expect(await page.evaluate(() => document.querySelector('#juiced')!.getAnimations().length)).toBeGreaterThan(0)
  expect(await page.evaluate(() => [...document.querySelector('#plain')!.attributes].map(({ name }) => name))).toEqual(['id'])

  const entries = ['index', 'dom/index', 'motion/index', 'intent/index', 'feedback/index', 'box/index'].map((entry) => DEV.replace('dev/index', entry))
  const missing = await page.evaluate(async (urls) => {
    const juice = (window as unknown as { juice: object }).juice
    const modules: object[] = await Promise.all(urls.map((url) => import(/* @vite-ignore */ url)))
    return modules.flatMap((module) => Object.entries(module).filter(([name, value]) => typeof value == 'function' && !(name in juice)).map(([name]) => name))
  }, entries)
  expect(missing).toEqual([])
})
