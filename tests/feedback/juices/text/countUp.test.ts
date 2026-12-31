// countUp, on the manual clock: the cubic ease-out ending on exactly `to`, decimals and locale, the starting
// number read from the text, a stop keeping the number shown and a finish writing the end, the reduced write,
// and nothing without a number or on an element with children.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { FiredDef, Handle } from '../../../../src/core/registry.js'
import { fakeTextDocument, fakeTextElement, removeTextFakes } from '../../../helpers/fake-text.js'
import { fresh } from '../../../helpers/fresh.js'

const FRAME_MS = 20

let lib: Awaited<ReturnType<typeof fresh>>
let countUp: FiredDef<any>

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  fakeTextDocument('en-AU')
  // Loaded after the fresh modules, so it runs on the same clock as the test.
  ;({ countUp } = await import('../../../../src/feedback/juices/text/countUp.js'))
})

afterEach(removeTextFakes)

// Counts on an element with the given spec, its parameters resolved as the runtime does.
function fire(el: Element, spec: object, reduced = false): Handle | undefined {
  const rand = mulberry32(1)
  const p = lib.params(countUp, spec, { intensity: 1 }, rand, reduced)
  return countUp.play({ index: 0, delay: 0, rand, el, reduced } as never, p as never) as Handle | undefined
}

// Steps the clock through `ms`.
function run(ms: number): void {
  for (let left = ms; left > 0; left -= FRAME_MS) lib.clock.step(Math.min(FRAME_MS, left))
}

it('counts on a cubic ease-out and ends on exactly to, in the page language', () => {
  const el = fakeTextElement('0')
  fire(el, { to: 1250 })
  run(400)
  expect(el.textContent).toBe('1,094')
  run(400)
  expect(el.textContent).toBe('1,250')
})

it('writes its decimals in the locale given', () => {
  const el = fakeTextElement('0')
  fire(el, { to: 1234.5, decimals: 2, locale: 'de-DE' })
  run(800)
  expect(el.textContent).toBe('1.234,50')
})

it('starts from the number the element shows, or from the one given, and reads juice-to', () => {
  const shown = fakeTextElement('1,000')
  fire(shown, { to: 2000 })
  run(400)
  expect(shown.textContent).toBe('1,875')
  const given = fakeTextElement('Score')
  given.setAttribute('juice-to', '100')
  fire(given, { from: 50 })
  run(400)
  expect(given.textContent).toBe('94')
})

it('keeps the number it shows when stopped, so the next count carries on from there, and finish writes the end', () => {
  const el = fakeTextElement('0')
  fire(el, { to: 1250 })!
    .cancel()
  expect(el.textContent).toBe('0')
  const run1 = fire(el, { to: 1250 })!
  run(400)
  run1.cancel()
  run(400)
  expect(el.textContent).toBe('1,094')
  const run2 = fire(el, { to: 2000 })!
  lib.clock.step(FRAME_MS)
  expect(Number(el.textContent.replace(',', ''))).toBeGreaterThan(1094)
  run2.finish()
  expect(el.textContent).toBe('2,000')
})

it('writes the end at once under reduced motion or with no duration', () => {
  const reduced = fakeTextElement('0')
  expect(fire(reduced, { to: 42 }, true)).toBeUndefined()
  expect(reduced.textContent).toBe('42')
  const instant = fakeTextElement('0')
  fire(instant, { to: 7, duration: 0 })
  expect(instant.textContent).toBe('7')
})

it('does nothing without a number to count to, or on an element with children', () => {
  const bare = fakeTextElement('3')
  expect(fire(bare, {})).toBeUndefined()
  const parent = fakeTextElement('3')
  parent.append(fakeTextElement('4'))
  expect(fire(parent, { to: 10 })).toBeUndefined()
  run(800)
  expect([bare.textContent, parent.textContent]).toEqual(['3', '34'])
})

it("counts on from the number shown on a German page, read as that page writes it", () => {
  fakeTextDocument('de-DE')
  const el = fakeTextElement('1.250')
  fire(el, { to: 2250 })
  run(400)
  expect(el.textContent).toBe('2.125')
})
