// call: the function given the play's context, the step waiting for a handle it returns and for a promise, a
// rejected promise raising nothing, and nothing from an attribute.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PlayContext } from '../../../../src/core/registry.js'
import { call } from '../../../../src/feedback/juices/flow/call.js'
import { fakeAnimations, flush, oneShotJuice, removeAnimationFakes, type FakeTimeline } from '../../../helpers/fake-animation.js'
import { fakeFlowElement } from '../../../helpers/fake-flow.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline
let ping: ReturnType<typeof oneShotJuice>

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  ping = oneShotJuice()
  lib.use(call, ping.def)
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

it('calls its function with the context, once per target', () => {
  const el = fakeFlowElement()
  const seen: PlayContext[] = []
  lib.play([{ type: 'call', fn: (ctx: PlayContext) => seen.push(ctx) }], el)
  expect(seen.map((ctx) => ctx.el)).toEqual([el])
})

it('holds the next step until a handle it returns finishes', async () => {
  const el = fakeFlowElement()
  const wait = new Animation(new KeyframeEffect(null, null, 100))
  wait.play()
  lib.play([{ type: 'call', fn: () => wait }, { type: 'pause' }, { type: 'ping' }], el)
  await timeline.advance(50)
  expect(ping.plays).toHaveLength(0)
  await timeline.advance(60)
  expect(ping.plays).toHaveLength(1)
})

it('holds the next step until a promise it returns settles', async () => {
  const el = fakeFlowElement()
  let resolve!: () => void
  lib.play([{ type: 'call', fn: () => new Promise<void>((done) => (resolve = done)) }, { type: 'pause' }, { type: 'ping' }], el)
  await flush()
  expect(ping.plays).toHaveLength(0)
  resolve()
  await flush()
  expect(ping.plays).toHaveLength(1)
})

// Vitest fails the run on any unhandled rejection, so this also shows the rejection is caught.
it('turns a rejected promise into a warning and carries on, raising nothing', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const run = lib.play([{ type: 'call', fn: () => Promise.reject(new Error('refused')) }, { type: 'pause' }, { type: 'ping' }], fakeFlowElement())
  await run.finished
  await flush()
  expect([ping.plays.length, warn.mock.calls.length]).toEqual([1, 1])
})

it('does nothing without a function, as from an attribute, with one warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  lib.play([{ type: 'call' }], fakeFlowElement())
  expect(warn).toHaveBeenCalledTimes(1)
})
