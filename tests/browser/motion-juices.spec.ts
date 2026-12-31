// The Motion juices in Chromium, Firefox and WebKit: travel, open, become, smooth and follow on the manual clock,
// with reduced motion and detaching. Positions are read from the screen, so every check is of what is drawn.
import { expect, test, type Page } from '@playwright/test'
import { openStage } from '../helpers/browser.js'

// How far a drawn position may move across a change and still count as no jump, in px.
const DRAWN_TOLERANCE_PX = 0.5
// How close become's first frame sits on the old element's box, in px.
const BOX_TOLERANCE_PX = 1

const rows = (count: number, extra = '') =>
  `<div class="list" id="list" ${extra}>${Array.from({ length: count }, (_, i) => `<div class="row" id="r${i + 1}"></div>`).join('')}</div>`
const card = `<div class="card" id="card" juice-become="c1"><span class="title" id="ct" juice-become="t1"></span></div>
  <div class="page" id="page" hidden><span class="title" id="pt"></span></div>`
// Hands the card's names to the page and shows it, or hands them back and hides the page.
const SWAP = `window.swap = (to) => {
  const [from, into] = to == 'page' ? [['card', 'ct'], ['page', 'pt']] : [['page', 'pt'], ['card', 'ct']]
  from.forEach((id) => document.getElementById(id).removeAttribute('juice-become'))
  into.forEach((id, i) => document.getElementById(id).setAttribute('juice-become', i ? 't1' : 'c1'))
  document.getElementById('page').hidden = to != 'page'
}`

// Opens the fixture with the manual clock, writes the markup into the stage, runs any setup, then binds the
// document. Page errors are collected for the check after each test.
async function open(page: Page, html: string, setup = ''): Promise<void> {
  await openStage(page, { path: '/fixtures/motion-juices.html', global: 'juiceMotion', frames: 2, manualClock: true }, html, setup)
}

// Every juice event so far, as "id:name".
const events = (page: Page) => page.evaluate(() => window.juiceMotion.events)

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors?: string[] }).errors ?? []).toEqual([])
  expect(await page.evaluate(() => window.juiceMotion?.rejections ?? [])).toEqual([])
})

test.describe('travel', () => {
  test('after an add at the top, a removal, a reversal and a child growing, each child starts where it was drawn and lands at 0', async ({ page }) => {
    await open(page, rows(3, 'juice-travel'))
    const results = await page.evaluate(async () => {
      const { box, rest, inline, frames } = window.juiceMotion
      const list = document.getElementById('list')!
      const ids = () => [...list.children].map((child) => child.id)
      const out: { change: string; jump: number; moved: boolean; left: string[] }[] = []
      // Makes a change, waits for the juice to hear it, and reports how far any kept child's drawn corner jumped,
      // whether anything was moved, and what each child carries once at rest.
      const check = async (change: string, fn: () => void, wait: () => Promise<unknown>) => {
        const before = new Map(ids().map((id) => [id, box(id)]))
        fn()
        await wait()
        let jump = 0
        let moved = false
        for (const id of ids()) {
          const was = before.get(id)
          if (was) jump = Math.max(jump, Math.abs(box(id)[0]! - was[0]!), Math.abs(box(id)[1]! - was[1]!))
          moved ||= !!inline(id, 'translate')
        }
        rest()
        // The landing's event and fresh measure come on promises, before the next change.
        for (let i = 0; i < 6; i++) await Promise.resolve()
        out.push({ change, jump, moved, left: ids().map((id) => inline(id, 'translate') + inline(id, 'scale')) })
      }
      const microtask = () => Promise.resolve()
      await check('add', () => {
        const row = document.createElement('div')
        row.className = 'row'
        row.id = 'r0'
        list.prepend(row)
      }, microtask)
      await check('remove', () => document.getElementById('r2')!.remove(), microtask)
      await check('reverse', () => list.append(...[...list.children].reverse()), microtask)
      await check('grow', () => ((list.firstElementChild as HTMLElement).style.height = '80px'), () => frames(2))
      return out
    })
    expect(results.map((result) => result.change)).toEqual(['add', 'remove', 'reverse', 'grow'])
    for (const result of results) {
      expect(result.jump, result.change).toBeLessThan(DRAWN_TOLERANCE_PX)
      expect(result.moved, result.change).toBe(true)
      expect(result.left.every((value) => value == ''), result.change).toBe(true)
    }
  })

  test('a change measures once: each child and the container are read one time', async ({ page }) => {
    await open(page, rows(3, 'juice-travel'))
    const counts = await page.evaluate(async () => {
      const { frames, measured } = window.juiceMotion
      const list = document.getElementById('list')!
      const counts = await measured(async () => {
        const row = document.createElement('div')
        row.className = 'row'
        list.prepend(row)
        await Promise.resolve()
        await frames(3)
      })
      return [list, ...list.children].map((el) => counts.get(el) ?? 0)
    })
    expect(counts).toEqual([1, 1, 1, 1, 1])
  })

  test('a new child is marked entering for the lead, then grows from 0.83', async ({ page }) => {
    await open(page, rows(2, 'juice-travel'))
    const seen = await page.evaluate(async () => {
      const { step, rest, inline } = window.juiceMotion
      const row = document.createElement('div')
      row.className = 'row'
      row.id = 'new'
      document.getElementById('list')!.prepend(row)
      await Promise.resolve()
      const entering = () => row.hasAttribute('data-juice-entering')
      const first = { entering: entering(), scale: inline('new', 'scale') }
      step(6, 10)
      const at60 = { entering: entering(), scale: inline('new', 'scale') }
      step(1, 10)
      const at70 = entering()
      step(2, 16)
      const growing = parseFloat(inline('new', 'scale'))
      rest()
      return { first, at60, at70, growing, after: inline('new', 'scale') }
    })
    expect(seen.first).toEqual({ entering: true, scale: '0.83' })
    expect(seen.at60).toEqual({ entering: true, scale: '0.83' })
    expect(seen.at70).toBe(false)
    expect(seen.growing).toBeGreaterThan(0.83)
    expect(seen.after).toBe('')
  })

  test('with a stagger the rows go top first, each after its index times the gap', async ({ page }) => {
    await open(page, rows(4, 'juice-travel="50"'))
    const still = await page.evaluate(async () => {
      const { step, inline } = window.juiceMotion
      const list = document.getElementById('list')!
      list.append(...[...list.children].reverse())
      await Promise.resolve()
      const order = [...list.children].map((child) => child.id)
      const start = order.map((id) => inline(id, 'translate'))
      // Which rows still sit where the change left them.
      const unmoved = () => order.map((id, i) => inline(id, 'translate') == start[i])
      step(1)
      const at16 = unmoved()
      step(2)
      const at48 = unmoved()
      step(2)
      const at80 = unmoved()
      step(3)
      const at128 = unmoved()
      step(3)
      const at176 = unmoved()
      return { at16, at48, at80, at128, at176 }
    })
    expect(still.at16).toEqual([false, true, true, true])
    expect(still.at48).toEqual([false, true, true, true])
    expect(still.at80).toEqual([false, false, true, true])
    expect(still.at128).toEqual([false, false, false, true])
    expect(still.at176).toEqual([false, false, false, false])
  })

  test('a change mid-move draws every row where it was and carries on', async ({ page }) => {
    await open(page, rows(4, 'juice-travel'))
    const result = await page.evaluate(async () => {
      const { step, rest, box, inline } = window.juiceMotion
      const list = document.getElementById('list')!
      const ids = [...list.children].map((child) => child.id)
      list.append(...[...list.children].reverse())
      await Promise.resolve()
      step(6)
      const before = ids.map((id) => box(id))
      list.append(...[...list.children].reverse())
      await Promise.resolve()
      const jump = Math.max(...ids.map((id, i) => Math.abs(box(id)[1]! - before[i]![1]!)))
      rest()
      return { jump, left: ids.map((id) => inline(id, 'translate')) }
    })
    expect(result.jump).toBeLessThan(DRAWN_TOLERANCE_PX)
    expect(result.left).toEqual(['', '', '', ''])
  })

  test('juice:travel fires once all have landed, and a newer change cancels the older one', async ({ page }) => {
    await open(page, rows(3, 'juice-travel'))
    const seen = await page.evaluate(async () => {
      const { step, rest, events } = window.juiceMotion
      const list = document.getElementById('list')!
      list.append(...[...list.children].reverse())
      await Promise.resolve()
      step(4)
      await Promise.resolve()
      const midway = events.length
      list.append(...[...list.children].reverse())
      await Promise.resolve()
      rest()
      for (let i = 0; i < 6; i++) await Promise.resolve()
      return { midway, after: [...events] }
    })
    expect(seen.midway).toBe(0)
    expect(seen.after).toEqual(['list:travel'])
  })

  test('a change in the container\'s width is a new layout and moves nothing', async ({ page }) => {
    const cells = Array.from({ length: 6 }, (_, i) => `<div id="c${i}" style="width: 90px; height: 40px"></div>`).join('')
    await open(page, `<div id="grid" juice-travel style="display: flex; flex-wrap: wrap; width: 300px">${cells}</div>`)
    const result = await page.evaluate(async () => {
      const { frames, inline, step, events } = window.juiceMotion
      const grid = document.getElementById('grid')!
      const before = document.getElementById('c2')!.getBoundingClientRect().top
      grid.style.width = '200px'
      await frames(3)
      step(3)
      return {
        wrapped: document.getElementById('c2')!.getBoundingClientRect().top != before,
        moved: [...grid.children].some((cell) => inline(cell.id, 'translate')),
        events: [...events],
      }
    })
    expect(result.wrapped).toBe(true)
    expect(result.moved).toBe(false)
    expect(result.events).toEqual([])
  })
})

test.describe('travel, a child hidden and shown', () => {
  test('its neighbours close up and open again, and it pops in, whether it was there at the start or not', async ({ page }) => {
    await open(page, rows(4, 'juice-travel').replace('id="r3"', 'id="r3" hidden'), `document.head.insertAdjacentHTML('beforeend', '<style>[hidden] { display: none !important }</style>')`)
    const results = await page.evaluate(async () => {
      const { box, inline, frames, rest } = window.juiceMotion
      const out: Record<string, unknown>[] = []
      // Shows or hides a child and reports how far the last row's drawn place jumped and what is moving.
      for (const [id, hidden] of [['r3', false], ['r2', true], ['r2', false]] as const) {
        const was = box('r4')[1]!
        const el = document.getElementById(id)!
        el.hidden = hidden
        await frames(3)
        out.push({ still: Math.abs(box('r4')[1]! - was) < 0.5, moving: !!inline('r4', 'translate'), entering: el.hasAttribute('data-juice-entering') })
        rest()
        await frames(1)
      }
      return out
    })
    expect(results).toEqual([
      { still: true, moving: true, entering: true },
      { still: true, moving: true, entering: false },
      { still: true, moving: true, entering: true },
    ])
  })
})

test.describe('open', () => {
  const panel = (state = '') => `<div class="panel" id="p" juice-open${state}><p id="body">Body</p></div>`

  test('closes to hidden and opens again, with no height or overflow left at rest and an event at each end', async ({ page }) => {
    await open(page, panel())
    const seen = await page.evaluate(async () => {
      const { rest, step, inline } = window.juiceMotion
      const p = document.getElementById('p')!
      const state = () => ({ hidden: p.hidden, height: inline('p', 'height'), overflow: inline('p', 'overflow') })
      p.setAttribute('juice-open', 'false')
      await Promise.resolve()
      step(3)
      const closing = state()
      rest()
      const closed = state()
      p.setAttribute('juice-open', '')
      await Promise.resolve()
      const opening = state()
      rest()
      return { closing, closed, opening, open: state(), events: [...window.juiceMotion.events] }
    })
    expect(seen.closing.hidden).toBe(false)
    expect(seen.closing.overflow).toBe('hidden')
    expect(parseFloat(seen.closing.height)).toBeLessThan(120)
    expect(seen.closed).toEqual({ hidden: true, height: '', overflow: '' })
    expect(seen.opening).toEqual({ hidden: false, height: '0px', overflow: 'hidden' })
    expect(seen.open).toEqual({ hidden: false, height: '', overflow: '' })
    expect(seen.events).toEqual(['p:close', 'p:open'])
  })

  test('a closed panel is hidden at once when it attaches', async ({ page }) => {
    await open(page, panel('="false"'))
    expect(await page.evaluate(() => document.getElementById('p')!.hidden)).toBe(true)
  })

  test('a change mid-move turns round with no jump and no new attach', async ({ page }) => {
    await open(page, panel())
    const seen = await page.evaluate(async () => {
      const { step, rest, attaches } = window.juiceMotion
      const p = document.getElementById('p')!
      const height = () => p.getBoundingClientRect().height
      p.setAttribute('juice-open', 'false')
      await Promise.resolve()
      step(8)
      const before = height()
      p.setAttribute('juice-open', 'true')
      await Promise.resolve()
      const after = height()
      step(1)
      const next = height()
      rest()
      return { before, after, next, end: height(), attaches: attaches.open, hidden: p.hidden }
    })
    expect(Math.abs(seen.after - seen.before)).toBeLessThan(DRAWN_TOLERANCE_PX)
    expect(seen.before).toBeGreaterThan(10)
    expect(Math.abs(seen.next - seen.after)).toBeLessThan(20)
    expect(seen.end).toBe(120)
    expect(seen.attaches).toBe(1)
    expect(seen.hidden).toBe(false)
  })

  test('content that grows while opening lands at its new height', async ({ page }) => {
    await open(page, panel('="false"'))
    const seen = await page.evaluate(async () => {
      const { step, frames, clock } = window.juiceMotion
      const p = document.getElementById('p')!
      p.setAttribute('juice-open', '')
      await Promise.resolve()
      step(3)
      document.getElementById('body')!.style.height = '200px'
      await frames(3)
      let last = 0
      for (let i = 0; i < 600 && clock.running; i++) {
        last = p.getBoundingClientRect().height
        step(1)
      }
      return { last, end: p.getBoundingClientRect().height }
    })
    expect(seen.end).toBe(200)
    expect(Math.abs(seen.last - seen.end)).toBeLessThan(DRAWN_TOLERANCE_PX)
  })

  test('it measures as a move starts and in none of the frames after, and a scroll part way changes nothing', async ({ page }) => {
    await open(page, `${panel('="false"')}<div style="height:3000px"></div>`)
    const seen = await page.evaluate(async () => {
      const { step, rest, frames, measured, clock } = window.juiceMotion
      const p = document.getElementById('p')!
      const height = () => p.getBoundingClientRect().height
      const starting = await measured(async () => {
        p.setAttribute('juice-open', '')
        await frames(3)
      })
      const moving = await measured(() => step(5))
      const before = height()
      scrollTo(0, 100)
      const scrolled = await measured(() => frames(3))
      const after = height()
      const running = clock.running
      // Read now: as the panel goes on growing, a browser may scroll on by itself to keep what is below it in place.
      const y = scrollY
      rest()
      return { starting: starting.get(p), moving: moving.size, scrolled: scrolled.size, before, after, running, end: height(), y }
    })
    // Once by the juice, and once more when the browser first reports the content's size.
    expect(seen.starting).toBeLessThanOrEqual(2)
    expect([seen.moving, seen.scrolled]).toEqual([0, 0])
    expect(seen).toMatchObject({ running: true, y: 100, end: 120 })
    expect(seen.after).toBe(seen.before)
  })

  test('a content-box panel with padding and a border lands at its natural height with no jump', async ({ page }) => {
    await open(page, `<div class="panel padded" id="p" juice-open="false"><p>Body</p></div>`)
    const seen = await page.evaluate(async () => {
      const { step, clock } = window.juiceMotion
      const p = document.getElementById('p')!
      p.setAttribute('juice-open', '')
      await Promise.resolve()
      let last = 0
      for (let i = 0; i < 600 && clock.running; i++) {
        last = p.getBoundingClientRect().height
        step(1)
      }
      return { last, end: p.getBoundingClientRect().height }
    })
    expect(seen.end).toBe(164)
    expect(Math.abs(seen.last - seen.end)).toBeLessThan(DRAWN_TOLERANCE_PX)
  })

  test('<details> opens on a spring by pointer and closes by Enter, with open removed only at the end', async ({ page }) => {
    await open(page, `<details id="d" juice-open><summary id="s">Head</summary><p>Body</p></details>`)
    await page.click('#s')
    const opening = await page.evaluate(() => {
      const { step, rest, inline } = window.juiceMotion
      const d = document.getElementById('d') as HTMLDetailsElement
      const first = { open: d.open, height: inline('d', 'height') }
      step(3)
      const partway = d.getBoundingClientRect().height
      rest()
      return { first, partway, end: d.getBoundingClientRect().height, height: inline('d', 'height') }
    })
    expect(opening.first).toEqual({ open: true, height: '30px' })
    expect(opening.partway).toBeGreaterThan(30)
    expect(opening.partway).toBeLessThan(130)
    expect(opening.end).toBe(130)
    expect(opening.height).toBe('')
    await page.focus('#s')
    await page.keyboard.press('Enter')
    const closing = await page.evaluate(async () => {
      const { step, rest, inline } = window.juiceMotion
      const d = document.getElementById('d') as HTMLDetailsElement
      step(3)
      const partway = { open: d.open, height: d.getBoundingClientRect().height }
      rest()
      await new Promise((resolve) => setTimeout(resolve))
      return { partway, open: d.open, height: inline('d', 'height'), events: [...window.juiceMotion.events] }
    })
    expect(closing.partway.open).toBe(true)
    expect(closing.partway.height).toBeLessThan(130)
    expect(closing.partway.height).toBeGreaterThan(30)
    expect(closing.open).toBe(false)
    expect(closing.height).toBe('')
    expect(closing.events).toEqual(['d:open', 'd:close'])
  })

  test('<details> closed by script mid-move lands at once', async ({ page }) => {
    await open(page, `<details id="d" juice-open><summary id="s">Head</summary><p>Body</p></details>`)
    await page.click('#s')
    const seen = await page.evaluate(async () => {
      const { step, inline, clock } = window.juiceMotion
      const d = document.getElementById('d') as HTMLDetailsElement
      step(3)
      d.open = false
      await new Promise((resolve) => setTimeout(resolve))
      return { open: d.open, height: inline('d', 'height'), running: clock.running, events: [...window.juiceMotion.events] }
    })
    expect(seen).toEqual({ open: false, height: '', running: false, events: ['d:close'] })
  })
})

test.describe('become', () => {
  test('a card handed to a page: the page starts on the card\'s box and lands on its own', async ({ page }) => {
    await open(page, card, SWAP)
    const seen = await page.evaluate(async () => {
      const { box, rest, frames, inline } = window.juiceMotion
      const from = box('card')
      ;(window as unknown as { swap: (to: string) => void }).swap('page')
      await frames(2)
      const start = box('page')
      rest()
      await Promise.resolve()
      return { from, start, left: inline('page', 'translate') + inline('page', 'scale'), events: [...window.juiceMotion.events] }
    })
    seen.start.forEach((side, i) => expect(Math.abs(side - seen.from[i]!)).toBeLessThan(BOX_TOLERANCE_PX))
    expect(seen.left).toBe('')
    expect(seen.events.sort()).toEqual(['page:become', 'pt:become'])
  })

  test('the nested title keeps its own proportions every frame, not the page\'s', async ({ page }) => {
    await open(page, card, SWAP)
    const seen = await page.evaluate(async () => {
      const { box, step, frames, clock } = window.juiceMotion
      const ratio = (id: string) => box(id)[2]! / box(id)[3]!
      const old = ratio('ct')
      const own = 180 / 28
      const from = box('ct')
      ;(window as unknown as { swap: (to: string) => void }).swap('page')
      await frames(2)
      const first = box('pt')
      const ratios: number[] = []
      const pages: number[] = []
      for (let i = 0; i < 600 && clock.running; i++) {
        ratios.push(ratio('pt'))
        pages.push(ratio('page'))
        step(1)
      }
      return { old, own, ratios, pages, first, from }
    })
    const low = Math.min(seen.old, seen.own) * 0.98
    const high = Math.max(seen.old, seen.own) * 1.02
    expect(seen.ratios.length).toBeGreaterThan(20)
    for (const ratio of seen.ratios) {
      expect(ratio).toBeGreaterThanOrEqual(low)
      expect(ratio).toBeLessThanOrEqual(high)
    }
    expect(Math.max(...seen.pages) - Math.min(...seen.pages)).toBeGreaterThan(0.1)
    seen.first.forEach((side, i) => expect(Math.abs(side - seen.from[i]!)).toBeLessThan(BOX_TOLERANCE_PX))
  })

  test('back again, the card starts on the page\'s box; swapped mid-move, from where the page is drawn', async ({ page }) => {
    await open(page, card, SWAP)
    const seen = await page.evaluate(async () => {
      const { box, rest, step, frames } = window.juiceMotion
      const swap = (window as unknown as { swap: (to: string) => void }).swap
      swap('page')
      await frames(2)
      rest()
      const opened = box('page')
      swap('card')
      await frames(2)
      const back = box('card')
      rest()
      swap('page')
      await frames(2)
      step(6)
      const midway = box('page')
      swap('card')
      await frames(2)
      const turned = box('card')
      rest()
      return { opened, back, midway, turned, end: box('card') }
    })
    seen.back.forEach((side, i) => expect(Math.abs(side - seen.opened[i]!)).toBeLessThan(BOX_TOLERANCE_PX))
    seen.turned.forEach((side, i) => expect(Math.abs(side - seen.midway[i]!)).toBeLessThan(BOX_TOLERANCE_PX))
    expect(seen.end[2]).toBe(160)
  })

  test('a swap measures each named element as it is named and as it shows, and the frames after it measure nothing', async ({ page }) => {
    await open(page, card, SWAP)
    const seen = await page.evaluate(async () => {
      const { step, frames, measured } = window.juiceMotion
      const names = (counts: Map<Element, number>) => Object.fromEntries([...counts].map(([el, count]) => [el.id, count]))
      const swapping = await measured(async () => {
        ;(window as unknown as { swap: (to: string) => void }).swap('page')
        await frames(2)
      })
      const moving = await measured(() => step(5))
      return { swapping: names(swapping), moving: names(moving) }
    })
    expect(seen).toEqual({ swapping: { page: 2, pt: 2 }, moving: {} })
  })

  test('scrolled and resized part way, it carries on from where it was drawn and lands on its own box', async ({ page }) => {
    await open(page, `${card}<div style="height:3000px"></div>`, `${SWAP}; document.getElementById('page').style.width = '50vw'`)
    // The moving page's top, counted from the top of the document so that a scroll alone changes nothing.
    const top = () => page.evaluate(() => window.juiceMotion.box('page')[1]! + scrollY)
    await page.evaluate(async () => {
      ;(window as unknown as { swap: (to: string) => void }).swap('page')
      await window.juiceMotion.frames(2)
      window.juiceMotion.step(6)
    })
    const before = await top()
    await page.evaluate(async () => {
      scrollTo(0, 80)
      await window.juiceMotion.frames(3)
    })
    expect(Math.abs((await top()) - before)).toBeLessThan(DRAWN_TOLERANCE_PX)
    await page.setViewportSize({ width: 900, height: 600 })
    const seen = await page.evaluate(async () => {
      const { box, inline, frames, rest, clock } = window.juiceMotion
      await frames(3)
      const running = clock.running
      rest()
      const el = document.getElementById('page')!
      return { running, left: inline('page', 'translate') + inline('page', 'scale') + inline('page', '--juice-progress'), size: box('page').slice(2), own: [el.offsetWidth, el.offsetHeight] }
    })
    expect(seen).toMatchObject({ running: true, left: '' })
    expect(seen.size).toEqual(seen.own)
  })

  test('--juice-progress rises from 0 to 1 on the moving element and is removed at rest', async ({ page }) => {
    await open(page, card, SWAP)
    const seen = await page.evaluate(async () => {
      const { step, frames, clock, inline } = window.juiceMotion
      ;(window as unknown as { swap: (to: string) => void }).swap('page')
      await frames(2)
      const values: number[] = []
      for (let i = 0; i < 600 && clock.running; i++) {
        const value = inline('page', '--juice-progress')
        if (value) values.push(parseFloat(value))
        step(1)
      }
      return { values, after: inline('page', '--juice-progress') }
    })
    expect(seen.values.length).toBeGreaterThan(20)
    expect(seen.values[0]).toBe(0)
    expect(seen.values.at(-1)).toBeGreaterThan(0.99)
    expect(seen.values.every((value) => value >= 0)).toBe(true)
    expect(seen.after).toBe('')
  })

  test('an element hidden hands its name to one shown, and one shown with no match does not move', async ({ page }) => {
    await open(
      page,
      `<div class="card" id="a" juice-become="x"></div><div class="page" id="b" juice-become="x" hidden></div>
       <div class="card" id="solo" juice-become="lonely" hidden></div>`,
    )
    const seen = await page.evaluate(async () => {
      const { box, rest, frames, inline } = window.juiceMotion
      const from = box('a')
      document.getElementById('a')!.hidden = true
      document.getElementById('b')!.hidden = false
      document.getElementById('solo')!.hidden = false
      await frames(2)
      const start = box('b')
      const solo = inline('solo', 'translate') + inline('solo', 'scale')
      rest()
      await Promise.resolve()
      return { from, start, solo, events: [...window.juiceMotion.events] }
    })
    seen.start.forEach((side, i) => expect(Math.abs(side - seen.from[i]!)).toBeLessThan(BOX_TOLERANCE_PX))
    expect(seen.solo).toBe('')
    expect(seen.events).toEqual(['b:become'])
  })
})

test.describe('open on a dialog', () => {
  const dialog = `<button id="opener">Open</button><dialog id="dialog" juice-open style="width:300px;height:200px">Hello</dialog>`

  test('grows from the button that opened it, and just opens when that button has been hidden', async ({ page }) => {
    await open(page, dialog)
    const scales = await page.evaluate(async () => {
      const { inline, frames, rest } = window.juiceMotion
      const button = document.getElementById('opener')!
      const el = document.getElementById('dialog') as HTMLDialogElement
      const out: string[] = []
      for (const hide of [false, true]) {
        button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        if (hide) button.style.display = 'none'
        el.showModal()
        await frames(2)
        out.push(inline('dialog', 'scale'))
        rest()
        el.close()
      }
      return out
    })
    expect(parseFloat(scales[0]!)).toBeLessThan(0.5)
    expect(scales[1]).toBe('')
  })
})

test.describe('become, after a gesture', () => {
  test('a name last seen before the last press is not taken from, even when nothing was named in between', async ({ page }) => {
    await open(page, `<div class="card" id="card" juice-become="c1"></div><div class="page" id="page"></div>`)
    const moved = await page.evaluate(async () => {
      const { inline, frames } = window.juiceMotion
      document.getElementById('card')!.remove()
      await frames(3)
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      document.getElementById('page')!.setAttribute('juice-become', 'c1')
      await frames(3)
      return inline('page', 'translate')
    })
    expect(moved).toBe('')
  })
})

test.describe('smooth', () => {
  test('a <progress> and --juice-value follow data-value with no jump, turning round mid-move', async ({ page }) => {
    await open(page, `<progress id="bar" max="100" juice-smooth data-value="0"></progress>`)
    const seen = await page.evaluate(async () => {
      const { step, rest, inline } = window.juiceMotion
      const bar = document.getElementById('bar') as HTMLProgressElement
      const values: number[] = []
      bar.dataset.value = '60'
      await Promise.resolve()
      // Steps the clock, keeping the bar's value after each frame.
      const run = (count: number) => {
        for (let i = 0; i < count; i++) {
          step(1)
          values.push(bar.value)
        }
      }
      run(10)
      bar.dataset.value = '20'
      await Promise.resolve()
      run(10)
      rest()
      return { values, end: bar.value, css: inline('bar', '--juice-value') }
    })
    const steps = seen.values.slice(1).map((value, i) => Math.abs(value - seen.values[i]!))
    expect(Math.max(...steps)).toBeLessThan(6)
    expect(seen.values[9]).toBeGreaterThan(10)
    expect(seen.end).toBe(20)
    expect(seen.css).toBe('20')
  })

  test('from names the attribute it follows', async ({ page }) => {
    await open(page, `<div id="fill" juice-smooth="data-progress" data-progress="10"></div>`)
    const seen = await page.evaluate(async () => {
      const { rest, inline } = window.juiceMotion
      const first = inline('fill', '--juice-value')
      document.getElementById('fill')!.dataset.progress = '50'
      await Promise.resolve()
      rest()
      return { first, end: inline('fill', '--juice-value') }
    })
    expect(seen).toEqual({ first: '10', end: '50' })
  })
})

test.describe('follow', () => {
  test('on the mouse it is idle until the first move, which places it at once; then its centre springs to the pointer plus the offsets', async ({ page }) => {
    await open(page, `<div class="dot" id="dot" juice-follow="x:10, y:-20"></div>`)
    expect(await page.getAttribute('#dot', 'data-juice-idle')).toBe('')
    await page.mouse.move(300, 300)
    const centre = () =>
      page.evaluate(() => {
        const [left, top, width, height] = window.juiceMotion.box('dot')
        return [left! + width! / 2, top! + height! / 2]
      })
    const placed = await centre()
    expect(await page.getAttribute('#dot', 'data-juice-idle')).toBeNull()
    expect(Math.abs(placed[0]! - 310)).toBeLessThan(BOX_TOLERANCE_PX)
    expect(Math.abs(placed[1]! - 280)).toBeLessThan(BOX_TOLERANCE_PX)
    await page.mouse.move(400, 300)
    const right = await centre()
    await page.evaluate(() => window.juiceMotion.step(3))
    const partway = await centre()
    await page.evaluate(() => window.juiceMotion.rest())
    const landed = await centre()
    expect(Math.abs(right[0]! - 310)).toBeLessThan(BOX_TOLERANCE_PX)
    expect(partway[0]).toBeGreaterThan(310)
    expect(partway[0]).toBeLessThan(410)
    expect(Math.abs(landed[0]! - 410)).toBeLessThan(BOX_TOLERANCE_PX)
  })

  test('on an element it is placed by the new scroll, not the last, and stays put while that element is hidden', async ({ page }) => {
    await open(
      page,
      `<div id="lead" style="width:40px;height:40px;margin:300px 0 2000px 200px"></div>
       <div id="trail" juice-follow="#lead" style="position:fixed;left:0;top:0;width:20px;height:20px"></div>`,
    )
    const [behind, still] = await page.evaluate(async () => {
      const { box, frames, rest } = window.juiceMotion
      const middle = (id: string) => box(id)[1]! + box(id)[3]! / 2
      scrollTo(0, 100)
      await frames(3)
      rest()
      const behind = Math.abs(middle('trail') - middle('lead'))
      const was = middle('trail')
      document.getElementById('lead')!.style.display = 'none'
      scrollTo(0, 160)
      await frames(3)
      rest()
      return [behind, Math.abs(middle('trail') - was)]
    })
    expect(behind).toBeLessThan(0.5)
    expect(still).toBeLessThan(0.5)
  })

  test('a scroll measures its target once and the frames after it measure nothing; resized part way, it lands on the new place', async ({ page }) => {
    await open(
      page,
      `<div id="lead" style="position:absolute;left:50vw;top:300px;width:40px;height:40px"></div><div style="height:3000px"></div>
       <div id="trail" juice-follow="#lead" style="position:fixed;left:0;top:0;width:20px;height:20px"></div>`,
    )
    const counts = await page.evaluate(async () => {
      const { step, frames, measured } = window.juiceMotion
      const lead = document.getElementById('lead')!
      const scrolling = await measured(async () => {
        scrollTo(0, 100)
        await frames(3)
      })
      const moving = await measured(() => step(4))
      return [scrolling.get(lead), moving.size]
    })
    expect(counts).toEqual([1, 0])
    await page.setViewportSize({ width: 800, height: 600 })
    const { running, gaps } = await page.evaluate(async () => {
      const { box, frames, rest, clock } = window.juiceMotion
      await frames(3)
      const running = clock.running
      rest()
      const middle = (id: string) => [box(id)[0]! + box(id)[2]! / 2, box(id)[1]! + box(id)[3]! / 2]
      return { running, gaps: middle('trail').map((value, i) => Math.abs(value - middle('lead')[i]!)) }
    })
    expect(running).toBe(true)
    for (const gap of gaps) expect(gap).toBeLessThan(BOX_TOLERANCE_PX)
  })

  test('a touch pointer moves nothing', async ({ page }) => {
    await open(page, `<div class="dot" id="dot" juice-follow></div>`)
    const seen = await page.evaluate(() => {
      document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', clientX: 200, clientY: 200, bubbles: true }))
      window.juiceMotion.step(3)
      return { idle: document.getElementById('dot')!.hasAttribute('data-juice-idle'), translate: window.juiceMotion.inline('dot', 'translate') }
    })
    expect(seen).toEqual({ idle: true, translate: '' })
  })

  test('following a drag knob it is placed at once, trails it and leans, held to 16 degrees', async ({ page }) => {
    await open(
      page,
      `<div class="track"><button class="knob" id="k" juice-drag="x"></button><div class="tag" id="tag" juice-follow=".knob, y:-30, lean:60"></div></div>`,
    )
    const centre = (id: string) =>
      page.evaluate((target) => {
        const [left, top, width, height] = window.juiceMotion.box(target)
        return [left! + width! / 2, top! + height! / 2]
      }, id)
    const knob = await centre('k')
    const tag = await centre('tag')
    expect(Math.abs(tag[0]! - knob[0]!)).toBeLessThan(BOX_TOLERANCE_PX)
    expect(Math.abs(tag[1]! - (knob[1]! - 30))).toBeLessThan(BOX_TOLERANCE_PX)
    await page.mouse.move(knob[0]!, knob[1]!)
    await page.mouse.down()
    const turns: number[] = []
    const gaps: number[] = []
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(knob[0]! + i * 25, knob[1]!)
      await page.evaluate(() => window.juiceMotion.step(1))
      turns.push(parseFloat((await page.evaluate(() => window.juiceMotion.inline('tag', 'rotate'))) || '0'))
      gaps.push((await centre('k'))[0]! - (await centre('tag'))[0]!)
    }
    await page.mouse.up()
    await page.evaluate(() => window.juiceMotion.rest())
    expect(Math.max(...turns.map(Math.abs))).toBeCloseTo(16, 5)
    expect(Math.max(...gaps)).toBeGreaterThan(5)
    expect(await page.evaluate(() => window.juiceMotion.inline('tag', 'rotate'))).toBe('')
  })
})

test.describe('reduced motion', () => {
  test('every juice lands at once and still tells the page; follow on the mouse does not attach', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(
      page,
      `${rows(2, 'juice-travel')}<div class="panel" id="p" juice-open><p>Body</p></div>${card}
       <progress id="bar" max="100" juice-smooth data-value="0"></progress><div class="dot" id="dot" juice-follow></div>`,
      SWAP,
    )
    const seen = await page.evaluate(async () => {
      const { frames, inline, clock } = window.juiceMotion
      const row = document.createElement('div')
      row.className = 'row'
      row.id = 'new'
      document.getElementById('list')!.prepend(row)
      document.getElementById('p')!.setAttribute('juice-open', 'false')
      ;(window as unknown as { swap: (to: string) => void }).swap('page')
      document.getElementById('bar')!.dataset.value = '70'
      await frames(3)
      return {
        events: [...window.juiceMotion.events].sort(),
        entering: row.hasAttribute('data-juice-entering'),
        moved: ['r1', 'r2', 'new', 'page', 'pt'].filter((id) => inline(id, 'translate') || inline(id, 'scale')),
        hidden: document.getElementById('p')!.hidden,
        bar: (document.getElementById('bar') as HTMLProgressElement).value,
        idle: document.getElementById('dot')!.hasAttribute('data-juice-idle'),
        running: clock.running,
      }
    })
    expect(seen).toEqual({
      events: ['list:travel', 'p:close', 'page:become', 'pt:become'],
      entering: false,
      moved: [],
      hidden: true,
      bar: 70,
      idle: false,
      running: false,
    })
  })
})

test('detached mid-move, nothing is left on any element', async ({ page }) => {
  await open(
    page,
    `${rows(3, 'juice-travel="30"')}<div class="panel" id="p" juice-open><p>Body</p></div>${card}
     <progress id="bar" max="100" juice-smooth data-value="0"></progress>
     <div class="track"><button class="knob" id="k" juice-drag="x"></button><div class="tag" id="tag" juice-follow=".knob, y:-30"></div></div>
     <div class="dot" id="dot" juice-follow></div>`,
    SWAP,
  )
  await page.mouse.move(200, 200)
  const left = await page.evaluate(async () => {
    const { step, frames, leftovers } = window.juiceMotion
    const list = document.getElementById('list')!
    list.append(...[...list.children].reverse())
    const row = document.createElement('div')
    row.className = 'row'
    list.prepend(row)
    document.getElementById('p')!.setAttribute('juice-open', 'false')
    ;(window as unknown as { swap: (to: string) => void }).swap('page')
    document.getElementById('bar')!.dataset.value = '70'
    await frames(2)
    step(3)
    ;(window as unknown as { unbind: () => void }).unbind()
    await frames(2)
    step(3)
    return leftovers()
  })
  expect(left).toEqual([])
})
