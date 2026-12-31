// setVar: the property named with or without its dashes, kept at a duration of 0, and above it put back to the
// earlier inline value, or removed with the style attribute when there was none, on finish and on cancel.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setVar } from '../../../../src/feedback/juices/flow/setVar.js'
import { fakeAnimations, removeAnimationFakes, type FakeTimeline } from '../../../helpers/fake-animation.js'
import { fakeFlowElement } from '../../../helpers/fake-flow.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  lib.use(setVar)
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

it('sets the property with or without its dashes and keeps it at a duration of 0, an array as written', () => {
  const el = fakeFlowElement()
  lib.play([{ type: 'setVar', name: 'accent', value: 'red' }], el)
  lib.play([{ type: 'setVar', name: '--gap', value: [4, 8] }], el)
  expect(Object.fromEntries(el.declarations)).toEqual({ '--accent': 'red', '--gap': '4,8' })
})

it('puts back the earlier inline value when its duration ends, and when cancelled', async () => {
  const el = fakeFlowElement()
  el.style.setProperty('--accent', 'blue')
  lib.play([{ type: 'setVar', name: 'accent', value: 'red', duration: 100 }], el)
  expect(el.style.getPropertyValue('--accent')).toBe('red')
  await timeline.advance(100)
  expect(el.style.getPropertyValue('--accent')).toBe('blue')

  const run = lib.play([{ type: 'setVar', name: 'accent', value: 'green', duration: 100 }], el)
  await timeline.advance(30)
  run.cancel()
  await timeline.advance(0)
  expect(el.style.getPropertyValue('--accent')).toBe('blue')
})

it('played again before its duration ends, holds the value until the last one ends and then puts back the first', async () => {
  const el = fakeFlowElement()
  const timed = lib.blend([{ type: 'setVar', name: 'accent', value: 'red', duration: 100 }])
  timed.play(el)
  await timeline.advance(60)
  timed.play(el)
  await timeline.advance(60)
  expect(el.style.getPropertyValue('--accent')).toBe('red')
  await timeline.advance(40)
  expect(el.style.getPropertyValue('--accent')).toBe('')
})

it('removes the property and an empty style attribute when there was no earlier value', async () => {
  const el = fakeFlowElement()
  el.attributes.set('style', '')
  lib.play([{ type: 'setVar', name: 'accent', value: 'red', duration: 100 }], el)
  await timeline.advance(100)
  expect([el.declarations.size, el.attributes.has('style')]).toEqual([0, false])
})

it('does nothing without a name or a value, with a warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const el = fakeFlowElement()
  lib.play([{ type: 'setVar', value: 'red' }], el)
  lib.play([{ type: 'setVar', name: 'accent' }], el)
  expect([el.declarations.size, warn.mock.calls.length]).toEqual([0, 1])
})

it("puts the author's value back when runs that overlap have all ended, keeping the newest until then", async () => {
  const el = fakeFlowElement()
  el.style.setProperty('--accent', 'black')
  lib.play([{ type: 'setVar', name: 'accent', value: 'blue', duration: 300 }], el)
  await timeline.advance(100)
  lib.play([{ type: 'setVar', name: 'accent', value: 'green', duration: 300 }], el)
  await timeline.advance(200)
  expect(el.style.getPropertyValue('--accent')).toBe('green')
  await timeline.advance(100)
  expect(el.style.getPropertyValue('--accent')).toBe('black')
})
