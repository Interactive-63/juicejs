// toggleClass: toggling at a duration of 0, adding for a while above it and removing on cancel, adding in a hold
// and removing on release, and a delay that a cancel cuts short.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { toggleClass } from '../../../../src/feedback/juices/flow/toggleClass.js'
import { fakeAnimations, removeAnimationFakes, type FakeTimeline } from '../../../helpers/fake-animation.js'
import { fakeFlowElement } from '../../../helpers/fake-flow.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  lib.use(toggleClass)
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

it('toggles the class at a duration of 0', () => {
  const el = fakeFlowElement()
  const spec = [{ type: 'toggleClass', class: 'on' }]
  lib.play(spec, el)
  expect(el.classes.has('on')).toBe(true)
  lib.play(spec, el)
  expect(el.classes.has('on')).toBe(false)
})

it('played again before its duration ends, keeps the class on until the last one ends', async () => {
  const el = fakeFlowElement()
  const timed = lib.blend([{ type: 'toggleClass', class: 'on', duration: 100 }])
  timed.play(el)
  await timeline.advance(60)
  timed.play(el)
  await timeline.advance(60)
  expect(el.classes.has('on')).toBe(true)
  await timeline.advance(40)
  expect(el.classes.has('on')).toBe(false)
})

it('adds the class for its duration, and a cancel removes it early', async () => {
  const el = fakeFlowElement()
  lib.play([{ type: 'toggleClass', class: 'on', duration: 100 }], el)
  expect(el.classes.has('on')).toBe(true)
  await timeline.advance(100)
  expect(el.classes.has('on')).toBe(false)

  const run = lib.play([{ type: 'toggleClass', class: 'on', duration: 100 }], el)
  await timeline.advance(40)
  run.cancel()
  await timeline.advance(0)
  expect(el.classes.has('on')).toBe(false)
})

it('adds the class in a hold and removes it on release', async () => {
  const el = fakeFlowElement()
  const held = lib.blend([{ type: 'toggleClass', class: 'held' }])
  held.hold(el)
  await timeline.advance(10)
  expect(el.classes.has('held')).toBe(true)
  held.release(el)
  await timeline.advance(10)
  expect(el.classes.has('held')).toBe(false)
})

it('adds nothing when cancelled during its delay', async () => {
  const el = fakeFlowElement()
  const run = lib.play([{ type: 'toggleClass', class: 'on', duration: 100, delay: 50 }], el)
  await timeline.advance(20)
  run.cancel()
  await timeline.advance(100)
  expect(el.classes.size).toBe(0)
})

it('does nothing without a class, with one warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const el = fakeFlowElement()
  lib.play([{ type: 'toggleClass' }], el)
  expect([el.classes.size, warn.mock.calls.length]).toEqual([0, 1])
})

it('leaves a class the element already had, after a timed play and after a hold', async () => {
  const el = fakeFlowElement()
  el.classes.add('on')
  lib.play([{ type: 'toggleClass', class: 'on', duration: 100 }], el)
  await timeline.advance(100)
  expect(el.classes.has('on')).toBe(true)
  const held = lib.blend([{ type: 'toggleClass', class: 'on' }])
  held.hold(el)
  await timeline.advance(10)
  held.release(el)
  await timeline.advance(10)
  expect(el.classes.has('on')).toBe(true)
})
