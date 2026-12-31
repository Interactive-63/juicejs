// The binder in Chromium, Firefox and WebKit: both prefixes, every "when" it owns, disabled and inert
// controls, the viewport "whens", nodes added, moved and removed, juice-off and juice-intensity, events,
// channels and unbind.
import { expect, test, type Page } from '@playwright/test'
import { openStage } from '../helpers/browser.js'

const FAR_AWAY = { x: 1000, y: 700 }

// Opens the fixture, writes the markup into the stage, runs any setup, then binds the document. Page errors
// and unhandled rejections are collected for the check after each test.
async function open(page: Page, html: string, setup = ''): Promise<void> {
  await openStage(page, { path: '/fixtures/binder.html', global: 'juiceBinder', frames: 3 }, html, setup)
}

// Waits a few frames, so mutation records and observer reports have been handled.
const settle = (page: Page) => page.evaluate(() => window.juiceBinder.frames(3))
// Every play so far as "id:note".
const notes = (page: Page) => page.evaluate(() => window.juiceBinder.notes())
// Scrolls until an element coming up from below covers a share of the screen, and waits for that to be noticed.
async function cover(page: Page, id: string, share: number): Promise<void> {
  await page.evaluate(
    ([target, part]) => scrollTo(0, document.getElementById(target)!.getBoundingClientRect().top + scrollY - innerHeight * (1 - part)),
    [id, share] as const,
  )
  await settle(page)
  await settle(page)
}
// Whether an element is holding a blend.
const held = (page: Page, id: string) => page.evaluate((target) => window.juiceBinder.held(target), id)

test.afterEach(async ({ page }) => {
  expect((page as Page & { errors?: string[] }).errors ?? []).toEqual([])
  expect(await page.evaluate(() => window.juiceBinder?.rejections ?? [])).toEqual([])
})

test('both prefixes fire, and where both are on one element the short form wins', async ({ page }) => {
  await open(
    page,
    `<button id="a" juice-click="probe(short)">a</button>
     <button id="b" data-juice-click="probe(long)">b</button>
     <button id="c" juice-click="probe(short)" data-juice-click="probe(long)">c</button>`,
  )
  await page.click('#a')
  await page.click('#b')
  await page.click('#c')
  expect(await notes(page)).toEqual(['a:short', 'b:long', 'c:short'])
})

test('a custom prefix replaces juice in both forms', async ({ page }) => {
  await open(
    page,
    `<button id="a" jj-click="probe(short)">a</button>
     <button id="b" data-jj-click="probe(long)">b</button>
     <button id="c" juice-click="probe(old)">c</button>`,
    'window.juiceBinder.config({ prefix: "jj" })',
  )
  await page.click('#a')
  await page.click('#b')
  await page.click('#c')
  expect(await notes(page)).toEqual(['a:short', 'b:long'])
})

test('click fires by mouse and by Enter, with the event passed on', async ({ page }) => {
  await open(page, `<button id="a" juice-click="probe(go)">a</button>`)
  await page.click('#a')
  await page.focus('#a')
  await page.keyboard.press('Enter')
  const plays = await page.evaluate(() => window.juiceBinder.plays)
  expect(plays.map((play) => `${play.id}:${play.event}`)).toEqual(['a:click', 'a:click'])
})

test('hover holds on mouse enter and releases on leave, playing its -end blend', async ({ page }) => {
  await open(page, `<div id="card" class="card" juice-hover="probe(in)" juice-hover-end="probe(out)">card</div>`)
  await page.hover('#card')
  expect(await held(page, 'card')).toBe(true)
  await page.mouse.move(FAR_AWAY.x, FAR_AWAY.y)
  expect(await held(page, 'card')).toBe(false)
  const plays = await page.evaluate(() => window.juiceBinder.plays)
  expect(plays.map((play) => `${play.note}:${play.hold}`)).toEqual(['in:true', 'out:false'])
})

test('hover does nothing for a touch pointer', async ({ page }) => {
  await open(page, `<div id="card" class="card" juice-hover="probe(in)">card</div>`)
  await page.evaluate(() =>
    document.querySelector('#card')!.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true })),
  )
  expect(await notes(page)).toEqual([])
})

test("a mouse click's focus does not hold hover a second time, so leaving releases it", async ({ page }) => {
  await open(page, `<button id="b" juice-hover="probe(in)">button</button>`)
  await page.click('#b')
  expect(await held(page, 'b')).toBe(true)
  await page.mouse.move(FAR_AWAY.x, FAR_AWAY.y)
  expect(await held(page, 'b')).toBe(false)
  expect(await notes(page)).toEqual(['b:in'])
})

test('Tab holds hover through keyboard focus, and not with hoverOnFocus off', async ({ page }) => {
  await open(page, `<button id="b" juice-hover="probe(in)">button</button>`)
  await page.keyboard.press('Tab')
  expect(await held(page, 'b')).toBe(true)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  expect(await held(page, 'b')).toBe(false)

  await open(page, `<button id="b" juice-hover="probe(in)">button</button>`, 'window.juiceBinder.config({ hoverOnFocus: false })')
  await page.keyboard.press('Tab')
  expect(await notes(page)).toEqual([])
})

test('a hover held by mouse and keyboard releases only when both have let go', async ({ page }) => {
  await open(page, `<button id="b" juice-hover="probe(in)">button</button>`)
  await page.keyboard.press('Tab')
  await page.hover('#b')
  await page.mouse.move(FAR_AWAY.x, FAR_AWAY.y)
  expect(await held(page, 'b')).toBe(true)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  expect(await held(page, 'b')).toBe(false)
})

test('the pointer coming straight onto a button inside a card holds both', async ({ page }) => {
  await open(
    page,
    `<div id="card" class="card" juice-hover="probe(card)"><button id="b" juice-hover="probe(button)">button</button></div>`,
  )
  await page.mouse.move(FAR_AWAY.x, FAR_AWAY.y)
  await page.hover('#b')
  expect(await held(page, 'card')).toBe(true)
  expect(await held(page, 'b')).toBe(true)
  const box = (await page.locator('#card').boundingBox())!
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5)
  expect(await held(page, 'b')).toBe(false)
  expect(await held(page, 'card')).toBe(true)
})

test('focus holds on keyboard focus and releases on blur', async ({ page }) => {
  await open(page, `<button id="b" juice-focus="probe(f)" juice-focus-end="probe(gone)">button</button>`)
  await page.keyboard.press('Tab')
  expect(await held(page, 'b')).toBe(true)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  expect(await held(page, 'b')).toBe(false)
  expect(await notes(page)).toEqual(['b:f', 'b:gone'])
})

test('invalid is heard in the capture phase, and submit, change and input fire', async ({ page }) => {
  await open(
    page,
    `<form id="form" juice-submit="probe(sent)" onsubmit="return false">
       <input id="field" required juice-invalid="probe(bad)" juice-input="probe(typed)" juice-change="probe(changed)" />
     </form>`,
  )
  await page.evaluate(() => (document.querySelector('#field') as HTMLInputElement).checkValidity())
  await page.fill('#field', 'x')
  await page.evaluate(() => {
    const field = document.querySelector('#field') as HTMLInputElement
    field.dispatchEvent(new Event('change', { bubbles: true }))
    ;(document.querySelector('#form') as HTMLFormElement).requestSubmit()
  })
  expect(await notes(page)).toEqual(['field:bad', 'field:typed', 'field:changed', 'form:sent'])
})

test('a disabled, an aria-disabled and an inert control fire no click and no hover', async ({ page }) => {
  await open(
    page,
    `<button id="d1" disabled juice-click="probe" juice-hover="probe">1</button>
     <button id="d2" aria-disabled="true" juice-click="probe" juice-hover="probe">2</button>
     <div inert><button id="d3" juice-click="probe" juice-hover="probe">3</button></div>`,
  )
  await page.evaluate(() => {
    for (const id of ['d1', 'd2', 'd3']) {
      const el = document.getElementById(id)!
      el.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'mouse', bubbles: true }))
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
  })
  expect(await notes(page)).toEqual([])
})

test('inview plays once and marks the element seen; enter and leave play on each crossing', async ({ page }) => {
  await open(
    page,
    `<div class="tall"></div>
     <div id="seen" class="block" juice-inview="probe(seen)"></div>
     <div id="both" class="block" juice-enter="probe(in)" juice-leave="probe(out)"></div>
     <div id="quiet" class="block" juice-off juice-inview="probe(off)"></div>
     <div class="tall"></div>`,
  )
  expect(await notes(page)).toEqual([])
  await page.evaluate(() => document.querySelector('#both')!.scrollIntoView({ block: 'center' }))
  await expect.poll(() => notes(page)).toEqual(['seen:seen', 'both:in'])
  expect(await page.evaluate(() => document.querySelector('#seen')!.hasAttribute('data-juice-seen'))).toBe(true)
  expect(await page.evaluate(() => document.querySelector('#quiet')!.hasAttribute('data-juice-seen'))).toBe(true)
  await page.evaluate(() => scrollTo(0, 0))
  await expect.poll(() => notes(page)).toEqual(['seen:seen', 'both:in', 'both:out'])
  await page.evaluate(() => document.querySelector('#both')!.scrollIntoView({ block: 'center' }))
  await expect.poll(() => notes(page)).toEqual(['seen:seen', 'both:in', 'both:out', 'both:in'])
})

test('juice-threshold sets how much must show', async ({ page }) => {
  await open(
    page,
    `<div class="tall"></div>
     <div id="whole" style="height: 400px" juice-threshold="1" juice-inview="probe(whole)"></div>
     <div class="tall"></div>`,
  )
  await page.evaluate(() => {
    const top = document.querySelector('#whole')!.getBoundingClientRect().top + scrollY
    scrollTo(0, top - innerHeight + 200)
  })
  await settle(page)
  await settle(page)
  expect(await notes(page)).toEqual([])
  await page.evaluate(() => document.querySelector('#whole')!.scrollIntoView({ block: 'center' }))
  await expect.poll(() => notes(page)).toEqual(['whole:whole'])
})

test('an element taller than the screen counts by the screen, coming in and going out', async ({ page }) => {
  await open(
    page,
    `<div class="tall"></div>
     <div id="long" style="height: 600vh" juice-inview="probe(seen)" juice-enter="probe(in)" juice-leave="probe(out)"></div>
     <div class="tall"></div>`,
  )
  await cover(page, 'long', 0.15)
  expect(await notes(page)).toEqual([])
  await cover(page, 'long', 0.3)
  expect(await notes(page)).toEqual(['long:seen', 'long:in'])
  await cover(page, 'long', 1)
  expect(await notes(page)).toEqual(['long:seen', 'long:in'])
  await cover(page, 'long', 0.15)
  expect(await notes(page)).toEqual(['long:seen', 'long:in', 'long:out'])
})

test('an element that outgrows the screen after it is watched still counts by the screen', async ({ page }) => {
  await open(page, `<div class="tall"></div><div id="list" style="height: 100px" juice-inview="probe(seen)"></div><div class="tall"></div>`)
  await page.evaluate(() => (document.querySelector<HTMLElement>('#list')!.style.height = '3000vh'))
  await cover(page, 'list', 0.15)
  expect(await notes(page)).toEqual([])
  await cover(page, 'list', 0.3)
  expect(await notes(page)).toEqual(['list:seen'])
})

test('with a threshold of 1, an element taller than the screen plays when it fills it', async ({ page }) => {
  await open(page, `<div class="tall"></div><div id="long" style="height: 600vh" juice-threshold="1" juice-inview="probe(full)"></div>`)
  await cover(page, 'long', 0.8)
  expect(await notes(page)).toEqual([])
  await cover(page, 'long', 1)
  expect(await notes(page)).toEqual(['long:full'])
})

test('an element no taller than the screen counts by its own height, to the threshold and no less', async ({ page }) => {
  await open(page, `<div class="tall"></div><div id="page" style="height: 100vh" juice-inview="probe(seen)"></div><div class="tall"></div>`)
  await cover(page, 'page', 0.24)
  expect(await notes(page)).toEqual([])
  await cover(page, 'page', 0.26)
  expect(await notes(page)).toEqual(['page:seen'])
})

test('a threshold that is not a share from 0 to 1 falls back to the default, and the rest of the page still binds', async ({ page }) => {
  await open(
    page,
    `<div class="block" juice-threshold="50%" juice-inview="probe(percent)" id="percent"></div>
     <div class="block" juice-threshold="2" juice-inview="probe(two)" id="two"></div>
     <button id="after" juice-click="probe(after)">after</button>`,
  )
  await page.evaluate(() => document.querySelector('#two')!.scrollIntoView({ block: 'center' }))
  await expect.poll(async () => (await notes(page)).sort()).toEqual(['percent:percent', 'two:two'])
  await page.click('#after')
  expect((await notes(page)).at(-1)).toBe('after:after')
})

test('load plays on bind and on a node added later', async ({ page }) => {
  await open(page, `<div id="first" juice-load="probe(first)"></div><div id="host"></div>`)
  await page.evaluate(() => (document.querySelector('#host')!.innerHTML = '<div id="later" juice-load="probe(later)"></div>'))
  await settle(page)
  expect(await notes(page)).toEqual(['first:first', 'later:later'])
})

test('added nodes attach, a moved node stays attached once, and a removed node detaches and lets go', async ({ page }) => {
  await open(page, `<div id="host"></div><div id="other"></div>`)
  await page.evaluate(() => {
    document.querySelector('#host')!.innerHTML =
      '<div id="s" juice-stay="y, radius:120"></div><button id="h" juice-hover="probe(in)">h</button>'
  })
  await settle(page)
  expect(await page.evaluate(() => window.juiceBinder.attached)).toEqual([{ id: 's', params: { axis: 'y', radius: 120 } }])
  expect(await page.evaluate(() => document.querySelector('#s')!.getAttribute('data-juice-stay'))).toBe('on')

  await page.evaluate(() => document.querySelector('#other')!.append(document.querySelector('#s')!))
  await settle(page)
  expect(await page.evaluate(() => [window.juiceBinder.attached.length, window.juiceBinder.detached.length])).toEqual([1, 0])

  await page.hover('#h')
  const result = await page.evaluate(async () => {
    const button = document.querySelector('#h')!
    const animation = button.getAnimations()[0]!
    const stay = document.querySelector('#s')!
    button.remove()
    stay.remove()
    await window.juiceBinder.frames(3)
    return { rate: animation.playbackRate, detached: window.juiceBinder.detached, state: stay.hasAttribute('data-juice-stay') }
  })
  expect(result).toEqual({ rate: -1, detached: ['s'], state: false })
})

test('juice-off stops every "when" beneath it, and adding or removing it detaches or attaches again', async ({ page }) => {
  await open(
    page,
    `<div juice-off><button id="o" juice-click="probe">o</button></div>
     <div id="wrap"><div id="s" juice-stay></div></div>`,
  )
  await page.click('#o')
  expect(await notes(page)).toEqual([])
  await page.evaluate(() => document.querySelector('#wrap')!.setAttribute('data-juice-off', ''))
  await settle(page)
  expect(await page.evaluate(() => window.juiceBinder.detached)).toEqual(['s'])
  await page.evaluate(() => document.querySelector('#wrap')!.removeAttribute('data-juice-off'))
  await settle(page)
  expect(await page.evaluate(() => window.juiceBinder.attached.length)).toBe(2)
})

test('a held hover is released when its attribute is taken off, and when juice-off is put on around it', async ({ page }) => {
  await open(page, `<div id="wrap"><div id="card" class="card" juice-hover="probe(in)">card</div></div>`)
  await page.hover('#card')
  expect(await held(page, 'card')).toBe(true)
  await page.evaluate(() => document.querySelector('#card')!.removeAttribute('juice-hover'))
  await settle(page)
  expect(await held(page, 'card')).toBe(false)

  await page.evaluate(() => document.querySelector('#card')!.setAttribute('juice-hover', 'probe(in)'))
  await page.mouse.move(FAR_AWAY.x, FAR_AWAY.y)
  await page.hover('#card')
  expect(await held(page, 'card')).toBe(true)
  await page.evaluate(() => document.querySelector('#wrap')!.setAttribute('juice-off', ''))
  await settle(page)
  expect(await held(page, 'card')).toBe(false)
})

test('an event named on an element already on the page is heard, with nothing else added', async ({ page }) => {
  await open(page, `<div id="late">late</div>`)
  await page.evaluate(() => document.querySelector('#late')!.setAttribute('juice-on-saved', 'probe(saved)'))
  await settle(page)
  await page.evaluate(() => dispatchEvent(new CustomEvent('saved')))
  expect(await notes(page)).toEqual(['late:saved'])
})

test('a juice attribute added to an element that had none attaches, watches, listens and plays load', async ({ page }) => {
  await open(page, `<div id="s">s</div><div id="seen" class="block"></div><div id="late">late</div>`)
  await page.evaluate(() => {
    document.querySelector('#s')!.setAttribute('juice-stay', '')
    document.querySelector('#seen')!.setAttribute('data-juice-enter', 'probe(in)')
    const late = document.querySelector('#late')!
    late.setAttribute('juice-on-ping', 'probe(ping)')
    late.setAttribute('juice-load', 'probe(load)')
  })
  await expect.poll(async () => (await notes(page)).sort()).toEqual(['late:load', 'seen:in'])
  await page.evaluate(() => document.querySelector('#late')!.dispatchEvent(new CustomEvent('ping')))
  expect((await notes(page)).at(-1)).toBe('late:ping')
  expect(await page.evaluate(() => window.juiceBinder.attached.map((juice) => juice.id))).toEqual(['s'])
})

test('removing the last juice attribute detaches what was attached', async ({ page }) => {
  await open(page, `<div id="s" juice-stay></div>`)
  await page.evaluate(() => {
    const stay = document.querySelector('#s')!
    // The probe's state shares its juice's name, so it goes too: nothing of either prefix is left.
    stay.removeAttribute('data-juice-stay')
    stay.removeAttribute('juice-stay')
  })
  await settle(page)
  expect(await page.evaluate(() => window.juiceBinder.detached)).toEqual(['s'])
})

test('juice-intensity from the nearest ancestor reaches the play', async ({ page }) => {
  await open(
    page,
    `<div juice-intensity="2">
       <div data-juice-intensity="0.5"><button id="half" juice-click="probe">half</button></div>
       <button id="double" juice-click="probe">double</button>
       <button id="own" juice-intensity="3" juice-click="probe">own</button>
     </div>`,
  )
  await page.click('#half')
  await page.click('#double')
  await page.click('#own')
  const plays = await page.evaluate(() => window.juiceBinder.plays)
  expect(plays.map((play) => play.intensity)).toEqual([0.5, 2, 3])
})

test('on-<event> hears an element event, its juice: form from an attached juice, and a page-wide event', async ({ page }) => {
  await open(
    page,
    `<div id="one" juice-on-cart-added="probe(one)"><span id="inner"></span></div>
     <div id="two" juice-on-cart-added="probe(two)"></div>
     <div id="drag" juice-stay juice-on-snap="probe(snap)"></div>`,
  )
  await page.evaluate(() => document.querySelector('#inner')!.dispatchEvent(new CustomEvent('cart-added')))
  expect(await notes(page)).toEqual(['one:one'])
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('cart-added')))
  expect(await notes(page)).toEqual(['one:one', 'one:one', 'two:two'])
  await page.evaluate(() => window.juiceBinder.apis.get('drag')!.emit(document.querySelector('#drag')!, 'snap'))
  expect((await notes(page)).at(-1)).toBe('drag:snap')
})

test('a changed attached attribute attaches again with the new arguments', async ({ page }) => {
  await open(page, `<div id="s" juice-stay="x"></div>`)
  await page.evaluate(() => document.querySelector('#s')!.setAttribute('juice-stay', 'radius:5'))
  await settle(page)
  const result = await page.evaluate(() => ({ attached: window.juiceBinder.attached, detached: window.juiceBinder.detached }))
  expect(result).toEqual({
    attached: [
      { id: 's', params: { axis: 'x', radius: 80 } },
      { id: 's', params: { radius: 5 } },
    ],
    detached: ['s'],
  })
})

test('a channel target plays on every member, in both forms', async ({ page }) => {
  await open(
    page,
    `<button id="go" juice-click="probe(target:channel:fx)">go</button>
     <div id="m1" juice-channel="fx"></div>
     <div id="m2" data-juice-channel="other fx"></div>`,
  )
  await page.click('#go')
  expect(await notes(page)).toEqual(['m1:', 'm2:'])
})

test('unbind stops every "when" and detaches everything, and the root can be bound again', async ({ page }) => {
  await open(page, `<button id="b" juice-click="probe">b</button><div id="s" juice-stay></div>`)
  await page.evaluate(() => (window as unknown as { unbind: () => void }).unbind())
  await page.click('#b')
  expect(await notes(page)).toEqual([])
  expect(await page.evaluate(() => window.juiceBinder.detached)).toEqual(['s'])
  await page.evaluate(() => window.juiceBinder.bind())
  await page.click('#b')
  expect(await notes(page)).toEqual(['b:'])
})

test('press and hold without their Intent juices warn once each and do nothing', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => message.type() == 'warning' && warnings.push(message.text()))
  await open(page, `<button id="p" juice-press="probe">p</button><button juice-press>q</button><div juice-hold="probe"></div>`)
  await page.click('#p')
  expect(await notes(page)).toEqual([])
  expect(warnings.filter((text) => text.includes('Intent juice'))).toHaveLength(2)
})
