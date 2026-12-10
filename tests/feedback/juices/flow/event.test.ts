// event: a bubbling event of its name with its detail on each target, at once or after its delay, an array detail
// passed as written, and nothing without a name.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { event } from '../../../../src/feedback/juices/flow/event.js'
import { fakeAnimations, removeAnimationFakes, type FakeTimeline } from '../../../helpers/fake-animation.js'
import { fakeFlowElement } from '../../../helpers/fake-flow.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  lib.use(event)
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

it('dispatches a bubbling event of its name with its detail on each target, the array left as written', () => {
  const [a, b] = [fakeFlowElement(), fakeFlowElement()]
  lib.play([{ type: 'event', name: 'cart-added', detail: [1, 3], target: [a, b] }], a)
  for (const el of [a, b]) {
    const [sent] = el.events as CustomEvent[]
    expect([el.events.length, sent!.type, sent!.bubbles, sent!.detail]).toEqual([1, 'cart-added', true, [1, 3]])
  }
})

it('waits for its delay', async () => {
  const el = fakeFlowElement()
  lib.play([{ type: 'event', name: 'later', delay: 100 }], el)
  await timeline.advance(50)
  expect(el.events).toHaveLength(0)
  await timeline.advance(60)
  expect(el.events).toHaveLength(1)
})

it('does nothing without a name, with one warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const el = fakeFlowElement()
  lib.play([{ type: 'event' }], el)
  expect(el.events).toHaveLength(0)
  expect(warn).toHaveBeenCalledTimes(1)
})
