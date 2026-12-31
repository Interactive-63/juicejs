// scramble, on the manual clock: spaces kept, glyphs from its list revealing left to right, the real text and
// the element's own label back at the end or when stopped, and nothing on an element with children.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { FiredDef, Handle } from '../../../../src/core/registry.js'
import { fakeTextDocument, fakeTextElement, removeTextFakes } from '../../../helpers/fake-text.js'
import { fresh } from '../../../helpers/fresh.js'

const FRAME_MS = 20
const REAL = 'Hello world'

let lib: Awaited<ReturnType<typeof fresh>>
let scramble: FiredDef<any>

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  fakeTextDocument()
  // Loaded after the fresh modules, so it runs on the same clock as the test.
  ;({ scramble } = await import('../../../../src/feedback/juices/text/scramble.js'))
})

afterEach(removeTextFakes)

// Scrambles an element with the given spec, its parameters resolved as the runtime does.
function fire(el: Element, spec: object = {}): Handle | undefined {
  const rand = mulberry32(1)
  const p = lib.params(scramble, spec, { intensity: 1 }, rand, false)
  return scramble.play({ index: 0, delay: 0, rand, el } as never, p as never) as Handle | undefined
}

it('shows glyphs from its list in place of the characters not yet revealed, keeping spaces, left to right', () => {
  const el = fakeTextElement(REAL)
  fire(el, { chars: '#' })
  lib.clock.step(FRAME_MS)
  expect(el.textContent).toBe('##### #####')
  for (let i = 0; i < 15; i++) lib.clock.step(FRAME_MS)
  expect(el.textContent).toBe('Hello #####')
})

it('labels the element with the real text for the run, ends on it and takes the label off', () => {
  const el = fakeTextElement(REAL)
  fire(el)
  lib.clock.step(FRAME_MS)
  expect(el.getAttribute('aria-label')).toBe(REAL)
  for (let i = 0; i < 30; i++) lib.clock.step(FRAME_MS)
  expect(el.textContent).toBe(REAL)
  expect(el.hasAttribute('aria-label')).toBe(false)
})

it("puts the real text back when stopped or finished, and leaves the element's own label alone", () => {
  const stopped = fakeTextElement(REAL)
  stopped.setAttribute('aria-label', 'Greeting')
  const handle = fire(stopped)!
  lib.clock.step(FRAME_MS)
  handle.cancel()
  expect([stopped.textContent, stopped.getAttribute('aria-label')]).toEqual([REAL, 'Greeting'])
  const finished = fakeTextElement(REAL)
  fire(finished)!.finish()
  expect([finished.textContent, finished.hasAttribute('aria-label')]).toEqual([REAL, false])
})

it('does nothing on an element with children', () => {
  const parent = fakeTextElement('Hi')
  parent.append(fakeTextElement('there'))
  expect(fire(parent)).toBeUndefined()
})

it('played again part way through, starts from the real text and puts it back at the end', () => {
  const el = fakeTextElement(REAL)
  fire(el)
  lib.clock.step(FRAME_MS)
  fire(el)
  lib.clock.step(FRAME_MS)
  expect(el.getAttribute('aria-label')).toBe(REAL)
  for (let i = 0; i < 40; i++) lib.clock.step(FRAME_MS)
  expect([el.textContent, el.hasAttribute('aria-label')]).toEqual([REAL, false])
})
