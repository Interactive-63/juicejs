// reorder in Chromium, Firefox and WebKit: lifting by mouse, touch and keys, the place following the row's centre,
// the drop moving the node with no jump, a cancelled drop, edge scrolling, interruptions, disabled lists, reduced
// motion and detaching.
import { expect, test, type Page } from '@playwright/test'
import { box, openStage } from '../helpers/browser.js'

// Rows are 44 px tall and 8 px apart, so each row is 52 px below the last.
const PITCH = 52
const IDS = ['a', 'b', 'c', 'd', 'e']

// A list of rows that take focus, with the given attributes on the list and on each row.
const list = (attributes = 'juice-reorder', ids = IDS, id = 'l', row = '') =>
  `<ul class="list" id="${id}" ${attributes}>${ids.map((name) => `<li class="row" id="${name}" tabindex="0"${row}>${name}</li>`).join('')}</ul>`

// Opens the fixture, writes the markup into the stage, runs any setup, then binds the document. Page errors are
// collected for the check after each test.
async function open(page: Page, html: string, setup = ''): Promise<void> {
  await openStage(page, { path: '/fixtures/intent-second.html', global: 'juiceSecond', frames: 3 }, html, setup)
}

// Waits a few frames.
const settle = (page: Page, count = 3) => page.evaluate((frames) => window.juiceSecond.frames(frames), count)
// Every juice event so far, and the clicks.
const events = (page: Page) => page.evaluate(() => window.juiceSecond.events)
const reorders = async (page: Page) => (await events(page)).filter((entry) => entry.includes('reorder'))
const order = (page: Page, id = 'l') => page.evaluate((list) => window.juiceSecond.order(list), id)
// How far the writer has moved an element along y, from its translate.
async function moved(page: Page, id: string): Promise<number> {
  const value = await page.evaluate((target) => window.juiceSecond.inline(target, 'translate'), id)
  return parseFloat(value.split(' ')[1] ?? '0') || 0
}
// Whether the list and every row are at rest with no state; detached, with no style attribute left either.
const clean = (page: Page, id = 'l', detached = false) =>
  page.evaluate(
    ([list, gone]) =>
      [document.getElementById(list as string)!, ...document.getElementById(list as string)!.children].every(
        (el) =>
          !(gone ? el.hasAttribute('style') : (el as HTMLElement).style.length) &&
          ![...el.attributes].some((attribute) => attribute.name.startsWith('data-juice-')),
      ),
    [id, detached] as const,
  )
const lifted = (page: Page, id: string) => page.getAttribute(`#${id}`, 'data-juice-lifted')

// Presses a row at its centre with the mouse and moves it by dy in steps `gap` ms apart, still held.
async function hold(page: Page, id: string, dy: number, { steps = 6, gap = 16, dx = 0 } = {}): Promise<{ x: number; y: number }> {
  const b = await box(page, id)
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(gap)
    await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps)
  }
  return { x: x + dx, y: y + dy }
}

// Synthetic pointer events on an element, at a point on the page.
const point = (page: Page, id: string, type: string, x: number, y: number, init = {}) =>
  page.evaluate(([target, kind, px, py, extra]) => window.juiceSecond.point(target as string, kind as string, px as number, py as number, extra as PointerEventInit), [id, type, x, y, init] as const)

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors?: string[] }).errors ?? []).toEqual([])
  expect(await page.evaluate(() => window.juiceSecond?.rejections ?? [])).toEqual([])
})

test.describe('reorder by pointer', () => {
  test('a mouse lifts past the slop; the others make room, and the drop moves the node with no click', async ({ page }) => {
    await open(page, list())
    const b = await box(page, 'b')
    await page.mouse.move(b.x + 50, b.y + 22)
    await page.mouse.down()
    await page.mouse.move(b.x + 50, b.y + 25)
    expect(await lifted(page, 'b')).toBeNull()
    await page.mouse.move(b.x + 50, b.y + 22 + 60, { steps: 4 })
    expect(await lifted(page, 'b')).toBe('')
    await expect.poll(() => moved(page, 'b')).toBe(60)
    await expect.poll(() => moved(page, 'c')).toBe(-PITCH)
    expect(await moved(page, 'd')).toBe(0)
    await page.waitForTimeout(120)
    await page.mouse.up()
    expect(await order(page)).toEqual(['a', 'c', 'b', 'd', 'e'])
    expect(await lifted(page, 'b')).toBeNull()
    expect(await reorders(page)).toEqual(['b:reorderstart:1>1', 'b:reordermove:1>2', 'b:reorder:1>2', 'b:reorderend:1>2'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
    expect((await events(page)).filter((entry) => entry.endsWith('click'))).toEqual([])
  })

  test('one measure per lift: its place follows its centre past the cached midpoints', async ({ page }) => {
    await open(page, list())
    const a = await box(page, 'a')
    await page.evaluate(() => (window.juiceSecond.measures.counting = true))
    await hold(page, 'a', 2.6 * PITCH, { steps: 10 })
    const count = await page.evaluate(() => window.juiceSecond.measures.count)
    await page.mouse.up()
    // The list, its five rows and the page's scroll container, read once.
    expect(count).toBe(7)
    // Its centre passed b's, c's and then nearly d's midpoints: 2.6 pitches is short of d's by 0.4.
    expect((await reorders(page)).filter((entry) => entry.includes('move'))).toEqual(['a:reordermove:0>1', 'a:reordermove:1>2'])
    expect(await order(page)).toEqual(['b', 'c', 'a', 'd', 'e'])
    expect(a.height).toBe(PITCH - 8)
  })

  test('the drop draws every row where it was in the same frame, and a flick lands from its speed', async ({ page }) => {
    await open(page, list())
    const b = await box(page, 'b')
    const x = b.x + 50
    const y = b.y + 22
    await point(page, 'b', 'pointerdown', x, y)
    await point(page, 'b', 'pointermove', x, y + 20)
    await point(page, 'b', 'pointermove', x, y + 60)
    await settle(page, 40)
    const [before, after, ids] = await page.evaluate(
      ([px, py]) => {
        const lib = window.juiceSecond
        const was = lib.tops('l')
        lib.point('b', 'pointerup', px!, py!)
        return [was, lib.tops('l'), lib.order('l')] as const
      },
      [x, y + 60],
    )
    expect(ids).toEqual(['a', 'c', 'b', 'd', 'e'])
    for (const id of IDS) {
      expect(Math.abs(after[id]![1] - before[id]![1])).toBeLessThan(0.5)
    }
    // The same place reached by a flick carries on past it before it lands; let go still, it does not.
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
    const c = await box(page, 'c')
    await page.mouse.move(c.x + 50, c.y + 22)
    await page.mouse.down()
    for (const step of [1, 2, 3]) {
      await page.waitForTimeout(8)
      await page.mouse.move(c.x + 50, c.y + 22 + step * 20)
    }
    await page.mouse.up()
    const flung = await page.evaluate(() => window.juiceSecond.sample('c', 20))
    expect(Math.max(...flung)).toBeGreaterThan(14)
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('a list of one row lifts and drops in place', async ({ page }) => {
    await open(page, list('juice-reorder', ['a']))
    await hold(page, 'a', 30)
    expect(await lifted(page, 'a')).toBe('')
    await page.mouse.up()
    expect(await reorders(page)).toEqual(['a:reorderstart:0>0', 'a:reorderend:0>0'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('a touch lifts after the delay held still; moved first it lifts nothing; on a handle it lifts at once', async ({ page }) => {
    await open(page, list() + list('juice-reorder="handle:.grip"', ['p', 'q'], 'm', '').replace(/>(p|q)</g, '><span class="grip" id="g-$1">::</span>$1<'))
    const touch = { pointerType: 'touch' }
    const b = await box(page, 'b')
    await point(page, 'b', 'pointerdown', b.x + 50, b.y + 22, touch)
    await settle(page, 3)
    expect(await lifted(page, 'b')).toBeNull()
    await expect.poll(() => lifted(page, 'b')).toBe('')
    await point(page, 'b', 'pointerup', b.x + 50, b.y + 22, touch)
    expect(await reorders(page)).toEqual(['b:reorderstart:1>1', 'b:reorderend:1>1'])
    // Moved before the delay: handed back to the page.
    await point(page, 'b', 'pointerdown', b.x + 50, b.y + 22, touch)
    await point(page, 'b', 'pointermove', b.x + 50, b.y + 42, touch)
    await page.waitForTimeout(400)
    expect(await lifted(page, 'b')).toBeNull()
    await point(page, 'b', 'pointerup', b.x + 50, b.y + 42, touch)
    // A handle never pans, and lifts past the slop with no wait.
    expect(await page.evaluate(() => document.getElementById('g-p')!.style.touchAction)).toBe('none')
    const g = await box(page, 'g-p')
    await point(page, 'g-p', 'pointerdown', g.x + 5, g.y + 5, touch)
    await point(page, 'g-p', 'pointermove', g.x + 5, g.y + 15, touch)
    expect(await lifted(page, 'p')).toBe('')
    await point(page, 'g-p', 'pointerup', g.x + 5, g.y + 15, touch)
    // Off its handle, a row does not lift.
    const q = await box(page, 'q')
    await point(page, 'q', 'pointerdown', q.x + 150, q.y + 22)
    await point(page, 'q', 'pointermove', q.x + 150, q.y + 60)
    expect(await lifted(page, 'q')).toBeNull()
    await point(page, 'q', 'pointerup', q.x + 150, q.y + 60)
  })

  test('of a list inside a row of another, only the inner one lifts', async ({ page }) => {
    const inner = list('juice-reorder', ['p', 'q', 'r'], 'm')
    await open(page, list('juice-reorder', ['a', 'b', 'c'], 'l').replace('>b<', ` style="height:auto">b${inner}<`))
    await hold(page, 'p', 40)
    expect([await lifted(page, 'p'), await lifted(page, 'b')]).toEqual(['', null])
    await page.mouse.up()
    // Let go, the outer list lifts as it always did.
    await hold(page, 'a', 20)
    expect(await lifted(page, 'a')).toBe('')
    await page.mouse.up()
    expect((await reorders(page)).filter((entry) => entry.startsWith('b:'))).toEqual([])
  })

  test('a press on a field inside a row is left to the field', async ({ page }) => {
    await open(page, list().replace('>b<', '><input id="field" value="text">b<'))
    const f = await box(page, 'field')
    await page.mouse.move(f.x + 5, f.y + 5)
    await page.mouse.down()
    await page.mouse.move(f.x + 5, f.y + 60, { steps: 4 })
    await page.mouse.up()
    expect(await reorders(page)).toEqual([])
  })
})

test.describe('a cancelled drop', () => {
  // Cancels every juice:reorder, and moves the node itself in a microtask when asked to.
  const host = (moves: boolean) => `
    addEventListener('juice:reorder', (event) => {
      event.preventDefault()
      ${moves ? `queueMicrotask(() => { const { from, to } = event.detail; const list = event.target.parentElement; const row = list.children[from]; const target = list.children[to]; to > from ? target.after(row) : target.before(row) })` : ''}
    })`

  test('a host doing nothing gets everything back after a frame, the DOM untouched', async ({ page }) => {
    await open(page, list(), host(false))
    await hold(page, 'b', 60)
    await page.waitForTimeout(120)
    await page.mouse.up()
    expect(await order(page)).toEqual(IDS)
    await expect.poll(() => lifted(page, 'b')).toBeNull()
    expect(await reorders(page)).toEqual(['b:reorderstart:1>1', 'b:reordermove:1>2', 'b:reorder:1>2', 'b:reorderend:1>1'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('a host moving the node in a microtask gets no jump', async ({ page }) => {
    await open(page, list(), host(true))
    const b = await box(page, 'b')
    await point(page, 'b', 'pointerdown', b.x + 50, b.y + 22)
    await point(page, 'b', 'pointermove', b.x + 50, b.y + 82)
    await settle(page, 40)
    const [before, after] = await page.evaluate(async ([px, py]) => {
      const lib = window.juiceSecond
      const was = lib.tops('l')
      lib.point('b', 'pointerup', px!, py!)
      for (let i = 0; i < 4; i++) await null
      return [was, lib.tops('l')] as const
    }, [b.x + 50, b.y + 82])
    expect(await order(page)).toEqual(['a', 'c', 'b', 'd', 'e'])
    for (const id of IDS) expect(Math.abs(after[id]![1] - before[id]![1])).toBeLessThan(0.5)
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
    expect((await reorders(page)).at(-1)).toBe('b:reorderend:1>1')
  })
})

test.describe('edge scrolling', () => {
  test('near a scroll container\'s edge it scrolls, and the row stays under the pointer', async ({ page }) => {
    const ids = Array.from({ length: 20 }, (_, i) => (i == 1 ? 'b' : `r${i}`))
    await open(page, `<div class="scroller" id="s">${list('juice-reorder', ids)}</div>`)
    const s = await box(page, 's')
    const at = await hold(page, 'b', s.y + s.height - 10 - (await box(page, 'b')).y - 22)
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => document.getElementById('s')!.scrollTop)).toBeGreaterThan(50)
    const b = await box(page, 'b')
    expect(Math.abs(b.y + 22 - at.y)).toBeLessThan(2)
    await page.mouse.up()
    expect((await order(page)).indexOf('b')).toBeGreaterThan(4)
  })

  test('near the window\'s edge the page scrolls, and the row stays under the pointer', async ({ page }) => {
    const ids = Array.from({ length: 25 }, (_, i) => `r${i}`)
    await open(page, list('juice-reorder', ids) + '<div style="height: 1500px"></div>')
    const height = page.viewportSize()!.height
    const at = await hold(page, 'r1', height - 10 - ((await box(page, 'r1')).y + 22))
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(50)
    const r = await box(page, 'r1')
    expect(Math.abs(r.y + 22 - at.y)).toBeLessThan(2)
    await page.mouse.up()
  })
})

test.describe('edge scrolling by touch', () => {
  test('a touch held still away from the edges scrolls nothing', async ({ page }) => {
    const ids = Array.from({ length: 40 }, (_, i) => `r${i}`)
    await open(page, list('juice-reorder', ids))
    await page.evaluate(() => scrollTo(0, 500))
    const middle = page.viewportSize()!.height / 2
    const id = await page.evaluate((y) => document.elementFromPoint(document.getElementById('r1')!.getBoundingClientRect().x + 50, y)!.closest('.row')!.id, middle)
    const r = await box(page, id)
    await point(page, id, 'pointerdown', r.x + 50, r.y + 22, { pointerType: 'touch' })
    await expect.poll(() => lifted(page, id)).toBe('')
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => scrollY)).toBe(500)
    await point(page, id, 'pointerup', r.x + 50, r.y + 22, { pointerType: 'touch' })
  })
})

test.describe('reorder by keys', () => {
  test('Space lifts, arrows move it both ways, Space drops it and it keeps focus; the four events say where', async ({ page }) => {
    await open(page, list())
    await page.focus('#b')
    await page.keyboard.press('Space')
    expect(await lifted(page, 'b')).toBe('')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => moved(page, 'b')).toBe(2 * PITCH)
    await page.keyboard.press('Space')
    expect(await order(page)).toEqual(['a', 'c', 'd', 'b', 'e'])
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('b')
    expect(await reorders(page)).toEqual([
      'b:reorderstart:1>1',
      'b:reordermove:1>2',
      'b:reordermove:2>3',
      'b:reordermove:3>2',
      'b:reordermove:2>3',
      'b:reorder:1>3',
      'b:reorderend:1>3',
    ])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
    // Enter lifts and drops too.
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    expect(await order(page)).toEqual(['a', 'c', 'b', 'd', 'e'])
  })

  test('Escape and leaving the row put it back', async ({ page }) => {
    await open(page, list())
    await page.focus('#b')
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    expect(await lifted(page, 'b')).toBeNull()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Tab')
    expect(await lifted(page, 'b')).toBeNull()
    expect(await order(page)).toEqual(IDS)
    expect((await reorders(page)).filter((entry) => entry.includes('end'))).toEqual(['b:reorderend:1>1', 'b:reorderend:1>1'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('along x on a right to left page the left arrow moves a row on', async ({ page }) => {
    await open(page, `<div dir="rtl">${list('juice-reorder="x"', ['a', 'b', 'c']).replace('class="list"', 'class="list across"')}</div>`)
    await page.focus('#a')
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Space')
    expect(await order(page)).toEqual(['b', 'a', 'c'])
    expect((await reorders(page)).filter((entry) => entry.includes('move'))).toEqual(['a:reordermove:0>1'])
  })
})

test.describe('interruptions', () => {
  test('a second pointer is ignored; pointercancel and lost capture put it back', async ({ page }) => {
    await open(page, list())
    const b = await box(page, 'b')
    const d = await box(page, 'd')
    await point(page, 'b', 'pointerdown', b.x + 50, b.y + 22)
    await point(page, 'b', 'pointermove', b.x + 50, b.y + 82)
    await point(page, 'd', 'pointerdown', d.x + 50, d.y + 22, { pointerId: 2, isPrimary: false })
    await point(page, 'd', 'pointermove', d.x + 50, d.y + 82, { pointerId: 2, isPrimary: false })
    expect(await lifted(page, 'd')).toBeNull()
    await point(page, 'b', 'pointercancel', b.x + 50, b.y + 82)
    expect(await lifted(page, 'b')).toBeNull()
    await point(page, 'b', 'pointerdown', b.x + 50, b.y + 22)
    await point(page, 'b', 'pointermove', b.x + 50, b.y + 82)
    expect(await lifted(page, 'b')).toBe('')
    await page.evaluate(() => document.getElementById('l')!.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true })))
    expect(await lifted(page, 'b')).toBeNull()
    expect(await order(page)).toEqual(IDS)
    expect((await reorders(page)).filter((entry) => !entry.includes('move'))).toEqual(['b:reorderstart:1>1', 'b:reorderend:1>1', 'b:reorderstart:1>1', 'b:reorderend:1>1'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('the lifted row removed mid-drag ends it without error', async ({ page }) => {
    await open(page, list())
    const at = await hold(page, 'b', 60)
    await page.evaluate(() => document.getElementById('b')!.remove())
    await page.mouse.move(at.x, at.y + 30)
    await page.mouse.up()
    expect(await order(page)).toEqual(['a', 'c', 'd', 'e'])
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })

  test('a row added while one is lifted puts it back, and rows added and removed travel', async ({ page }) => {
    await open(page, list())
    await hold(page, 'b', 60)
    await page.evaluate(() => document.getElementById('l')!.insertAdjacentHTML('afterbegin', '<li class="row" id="f" tabindex="0">f</li>'))
    await expect.poll(() => lifted(page, 'b')).toBeNull()
    await page.mouse.up()
    expect(await order(page)).toEqual(['f', ...IDS])
    expect((await reorders(page)).at(-1)).toBe('b:reorderend:1>1')
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
    await page.evaluate(() => document.getElementById('c')!.remove())
    await settle(page, 2)
    expect(await moved(page, 'd')).toBeGreaterThan(0)
    await expect.poll(() => clean(page), { timeout: 3000 }).toBe(true)
  })
})

test.describe('limits', () => {
  test('a disabled list and a disabled row do not lift, by pointer or by keys', async ({ page }) => {
    await open(page, list('juice-reorder aria-disabled="true"') + list('juice-reorder', ['p', 'q'], 'm').replace('id="q"', 'id="q" aria-disabled="true"'))
    await hold(page, 'b', 60)
    await page.mouse.up()
    await hold(page, 'q', -60)
    await page.mouse.up()
    await page.focus('#q')
    await page.keyboard.press('Space')
    expect(await reorders(page)).toEqual([])
  })

  test('under reduced motion every decision and event happens, and rows jump', async ({ page }) => {
    await open(page, list(), 'window.juiceSecond.config({ reducedMotion: "on" })')
    await hold(page, 'b', 60)
    await settle(page, 1)
    expect(await moved(page, 'c')).toBe(-PITCH)
    await page.waitForTimeout(120)
    await page.mouse.up()
    expect(await order(page)).toEqual(['a', 'c', 'b', 'd', 'e'])
    await settle(page, 2)
    expect(await clean(page)).toBe(true)
    expect(await reorders(page)).toEqual(['b:reorderstart:1>1', 'b:reordermove:1>2', 'b:reorder:1>2', 'b:reorderend:1>2'])
  })

  test('detached while lifted, nothing is left on the list or any row', async ({ page }) => {
    await open(page, list('juice-reorder="handle:.grip"').replace(/>([a-e])</g, '><span class="grip">::</span>$1<'))
    await page.focus('#b')
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await settle(page, 4)
    await page.evaluate(() => (window as unknown as { unbind: () => void }).unbind())
    await settle(page, 2)
    expect(await clean(page, 'l', true)).toBe(true)
    expect(await page.evaluate(() => [...document.querySelectorAll('.grip')].every((grip) => !grip.hasAttribute('style')))).toBe(true)
  })
})
