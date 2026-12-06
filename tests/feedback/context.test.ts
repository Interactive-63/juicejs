// The play context: animate's timing, fill and composite rules, eases on options and keyframes, a node
// animated in place of the target, timers and after, and a target that cannot animate.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Handle } from '../../src/core/registry.js'
import type { Params } from '../../src/feedback/params.js'
import { fakeAnimations, fakeTarget, removeAnimationFakes, type FakeAnimation, type FakeTimeline } from '../helpers/fake-animation.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline
let added: Handle[]

beforeEach(async () => {
  timeline = fakeAnimations()
  lib = await fresh()
  added = []
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

// A context for one target, with the given parameters over a plain pulse's.
function contextFor(patch: Partial<Params> = {}, { hold = false, index = 0, el = fakeTarget() as object } = {}) {
  const p = { delay: 0, stagger: 0, duration: 300, mode: 'pulse', ...patch } as Params
  const add = (handle: Handle) => (added.push(handle), lib.track(handle))
  return lib.context({ origin: el, count: 3, hold, reduced: false, rand: Math.random, add }, p, el, index)
}

// The timing options an animate() call was given.
function timingOf(animation: Animation): KeyframeAnimationOptions {
  return (animation as unknown as FakeAnimation).effect!.timing
}

describe('animate', () => {
  it('sets the duration and the delay, with the stagger for the target index', () => {
    const ctx = contextFor({ delay: 10, stagger: 20 }, { index: 2 })
    expect(ctx.delay).toBe(50)
    expect(timingOf(ctx.animate([{}, { opacity: 0 }]))).toMatchObject({ duration: 300, delay: 50 })
  })

  it('fills by mode: none for pulse, backwards for from, forwards for to and in any hold', () => {
    const fill = (mode: string, hold = false) =>
      timingOf(contextFor({ mode } as never, { hold }).animate([{}, { opacity: 0 }])).fill
    expect([fill('pulse'), fill('from'), fill('to'), fill('pulse', true), fill('from', true)]).toEqual([
      'none',
      'backwards',
      'forwards',
      'forwards',
      'forwards',
    ])
  })

  it('never fills forwards when the last keyframe is rest, in to or in a hold, and marks the animation', () => {
    const toRest = (mode: string, hold = false) => contextFor({ mode } as never, { hold }).animate([{ opacity: 0 }, {}])
    expect([toRest('to'), toRest('pulse', true), toRest('from', true)].map((a) => timingOf(a).fill)).toEqual([
      'none',
      'none',
      'backwards',
    ])
    expect(lib.rests.has(toRest('to'))).toBe(true)
    expect(lib.rests.has(contextFor({ mode: 'to' } as never).animate([{}, { opacity: 0 }]))).toBe(false)
  })

  it('adds to the element when a keyframe has a transform or a filter, and replaces otherwise', () => {
    const ctx = contextFor()
    expect(timingOf(ctx.animate([{}, { transform: 'scale(2)' }])).composite).toBe('add')
    expect(timingOf(ctx.animate([{ filter: 'blur(2px)' }, {}])).composite).toBe('add')
    expect(timingOf(ctx.animate([{}, { opacity: 0.5 }])).composite).toBe('replace')
  })

  it('resolves the juice ease on the options, and runs keyframes that carry their own eases on a linear whole', () => {
    const ctx = contextFor({ ease: 'circ' })
    expect(timingOf(ctx.animate([{}, { opacity: 0 }])).easing).toBe('cubic-bezier(0,.55,.45,1)')
    const animation = ctx.animate([{ easing: 'ease-out' }, { opacity: 0, offset: 0.2, easing: 'spring(281, 0.66)' }, {}])
    const frames = (animation as unknown as FakeAnimation).effect!.keyframes!
    expect(timingOf(animation).easing).toBe('linear')
    expect(frames[0]!.easing).toBe('ease-out')
    expect(frames[1]!.easing).toBe(lib.ease('spring(281, 0.66)')[0])
  })

  it('lets the juice options win, resolving an ease given there', () => {
    const animation = contextFor().animate([{}, { opacity: 0 }], { duration: 50, easing: 'back' })
    expect(timingOf(animation)).toMatchObject({ duration: 50, easing: 'cubic-bezier(.34,1.56,.64,1)' })
  })

  it('registers the animation with the time controller and the run', () => {
    const animation = contextFor().animate([{}, { opacity: 0 }])
    expect(added).toEqual([animation])
    lib.time.scale(0.5)
    expect(animation.playbackRate).toBe(0.5)
  })

  it('gives nothing for a target that cannot animate', () => {
    expect(contextFor({}, { el: { name: 'scene object' } }).animate([{}, { opacity: 0 }])).toBeUndefined()
    expect(added).toEqual([])
  })

  it('animates a node the juice made in place of the target, on the same timing, and the run takes it in', () => {
    const target = fakeTarget()
    const node = fakeTarget()
    const animation = contextFor({ delay: 10 }, { el: target }).animate([{}, { opacity: 0.5 }], undefined, node)
    expect([target.animations.length, node.animations.length]).toEqual([0, 1])
    expect(timingOf(animation)).toMatchObject({ duration: 300, delay: 10 })
    expect(added).toEqual([animation])
  })
})

describe('timer and after', () => {
  it('times with a played targetless animation the run controls', async () => {
    const wait = contextFor().timer(200) as unknown as FakeAnimation
    expect(wait.effect!.target).toBeNull()
    expect(wait.playState).toBe('running')
    expect(added).toEqual([wait])
    let done = false
    void wait.finished.then(() => (done = true))
    await timeline.advance(199)
    expect(done).toBe(false)
    await timeline.advance(1)
    expect(done).toBe(true)
  })

  it('calls fn once the delay has passed, and one handle covers the wait and what fn started', async () => {
    const ctx = contextFor({ delay: 100 })
    let started: Handle | undefined
    const handle = ctx.after(() => (started = ctx.timer(300)))
    let finished = false
    void handle.finished.then(() => (finished = true))
    await timeline.advance(99)
    expect(started).toBeUndefined()
    await timeline.advance(1)
    expect(started).toBeDefined()
    handle.pause()
    expect((started as FakeAnimation).playState).toBe('paused')
    handle.play()
    await timeline.advance(300)
    expect(finished).toBe(true)
  })

  it('never calls fn once cancelled during the wait, and settles without rejecting', async () => {
    const fn = vi.fn()
    const handle = contextFor({ delay: 100 }).after(fn)
    let settled = false
    void handle.finished.then(() => (settled = true))
    handle.cancel()
    await timeline.advance(200)
    expect(fn).not.toHaveBeenCalled()
    expect(settled).toBe(true)
  })

  it('warns once when fn throws, and the handle still settles', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const handle = contextFor().after(() => {
      throw new Error('broken')
    })
    let settled = false
    void handle.finished.then(() => (settled = true))
    await timeline.advance(1)
    expect(settled).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
