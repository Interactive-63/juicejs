// The time controller: its rate, the running handles it reaches, freezing and overlapping freezes, scale
// during a freeze, and a turned handle keeping its direction.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAnimation, flush } from '../helpers/fake-animation.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
})

afterEach(() => {
  vi.restoreAllMocks()
})

// A running stand-in animation of the given length.
function handle(duration = 1000): FakeAnimation {
  const animation = new FakeAnimation({ timing: { duration } } as never)
  animation.play()
  return animation
}

it('starts at 1, follows scale(), and holds a negative rate at 0 with one warning', async () => {
  const { time } = await fresh()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(time.rate).toBe(1)
  time.scale(0.25)
  expect(time.rate).toBe(0.25)
  time.scale(-2)
  expect(time.rate).toBe(0)
  expect(warn).toHaveBeenCalledTimes(1)
})

describe('handles', () => {
  it('scale sets the rate of every running handle and of each new one', () => {
    const first = lib.track(handle())
    lib.time.scale(0.5)
    const second = lib.track(handle())
    expect(first.playbackRate).toBe(0.5)
    expect(second.playbackRate).toBe(0.5)
    lib.time.scale(2)
    expect([first.playbackRate, second.playbackRate]).toEqual([2, 2])
  })

  it('leaves a handle alone once it has finished or been cancelled', async () => {
    const finished = lib.track(handle())
    const cancelled = lib.track(handle())
    cancelled.finished.catch(() => {})
    finished.finish()
    cancelled.cancel()
    await flush()
    lib.time.scale(3)
    expect(finished.playbackRate).toBe(1)
    expect(cancelled.playbackRate).toBe(1)
  })

  it('does not touch a new handle already at the rate', () => {
    const fresh = handle()
    lib.track(fresh)
    expect(fresh.rates).toEqual([])
  })

  it('keeps a turned handle running backwards through scale and freeze', () => {
    const turned = lib.track(handle())
    lib.turn(turned)
    expect(turned.playbackRate).toBe(-1)
    lib.time.scale(0.5)
    expect(turned.playbackRate).toBe(-0.5)
    lib.time.freeze(100)
    expect(turned.playbackRate === 0).toBe(true)
    lib.clock.step(50)
    lib.clock.step(50)
    lib.clock.step(16)
    expect(turned.playbackRate).toBe(-0.5)
  })

  it('takes back a finished handle that is turned round, running backwards', async () => {
    const held = lib.track(handle())
    held.finish()
    await flush()
    lib.turn(held)
    lib.time.scale(0.25)
    expect(held.playbackRate).toBe(-0.25)
  })
})

describe('freeze', () => {
  it('holds every handle and the clock at 0, then restores the rate after ms of unscaled clock time', () => {
    lib.time.scale(0.5)
    const running = lib.track(handle())
    const dts: number[] = []
    lib.clock.add((dt) => dts.push(dt))
    lib.time.freeze(100)
    expect(lib.time.rate).toBe(0)
    expect(running.playbackRate).toBe(0)
    lib.clock.step(40)
    lib.clock.step(40)
    expect(lib.time.rate).toBe(0)
    lib.clock.step(40)
    expect(lib.time.rate).toBe(0.5)
    expect(running.playbackRate).toBe(0.5)
    lib.clock.step(40)
    expect(dts).toEqual([0, 0, 0, 20])
  })

  it('runs overlapping freezes to the latest end and restores the rate from before the first', () => {
    lib.time.scale(0.8)
    lib.time.freeze(100)
    lib.clock.step(50)
    lib.time.freeze(30)
    lib.clock.step(40)
    lib.time.freeze(80)
    lib.clock.step(50)
    expect(lib.time.rate).toBe(0)
    lib.clock.step(30)
    expect(lib.time.rate).toBe(0.8)
  })

  it('takes scale() during a freeze as the rate to return to, not the frozen rate', () => {
    const running = lib.track(handle())
    lib.time.freeze(50)
    lib.time.scale(2)
    expect(lib.time.rate).toBe(0)
    expect(running.playbackRate).toBe(0)
    lib.clock.step(50)
    expect(lib.time.rate).toBe(2)
    expect(running.playbackRate).toBe(2)
  })

  it('leaves the clock once the freeze ends', () => {
    lib.time.freeze(20)
    expect(lib.clock.running).toBe(true)
    lib.clock.step(20)
    expect(lib.clock.running).toBe(false)
  })
})
