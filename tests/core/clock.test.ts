// The clock: when it runs, the order of its phases, the frame gap, time rate, manual stepping and safety.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFrames, removeFakes, type FakeFrames } from '../helpers/fake-dom.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let frames: FakeFrames

beforeEach(async () => {
  frames = fakeFrames()
  lib = await fresh()
})

afterEach(() => {
  removeFakes()
  vi.restoreAllMocks()
})

describe('the frame loop', () => {
  it('starts with the first subscriber and stops with the last', () => {
    expect(lib.clock.running).toBe(false)
    const first = lib.clock.add(() => {})
    const second = lib.clock.add(() => {}, 'write')
    expect(lib.clock.running).toBe(true)
    expect(frames.pending).toBe(1)
    first()
    expect(frames.pending).toBe(1)
    second()
    expect(lib.clock.running).toBe(false)
    expect(frames.pending).toBe(0)
  })

  it('keeps requesting frames while anything is subscribed', () => {
    const remove = lib.clock.add(() => {})
    frames.frame()
    frames.frame()
    expect(frames.pending).toBe(1)
    remove()
    frames.frame()
    expect(frames.pending).toBe(0)
  })

  it('runs read, then update, then write, whatever order they were added in', () => {
    const order: string[] = []
    lib.clock.add(() => order.push('write'), 'write')
    lib.clock.add(() => order.push('update'))
    lib.clock.add(() => order.push('read'), 'read')
    frames.frame()
    expect(order).toEqual(['read', 'update', 'write'])
  })
})

describe('the frame gap', () => {
  it('advances by 0 on the first frame after starting from idle, then by the gap between frames', () => {
    const gaps: number[] = []
    const remove = lib.clock.add((dt) => gaps.push(dt))
    frames.frame(12)
    frames.frame(16)
    remove()
    frames.frame(500)
    lib.clock.add((dt) => gaps.push(dt))
    frames.frame(20)
    frames.frame(10)
    expect(gaps).toEqual([0, 16, 0, 10])
  })

  it('is clamped to CLOCK_MAX_DT', () => {
    const gaps: number[] = []
    lib.clock.add((dt) => gaps.push(dt))
    frames.frame()
    frames.frame(400)
    expect(gaps).toEqual([0, lib.CLOCK_MAX_DT])
  })

  it('follows time.rate in dt and now, while unscaled does not', () => {
    const seen: number[][] = []
    lib.clock.add((dt, now, unscaled) => seen.push([dt, now, unscaled]))
    frames.frame(10)
    frames.frame(20)
    lib.time.scale(0.5)
    frames.frame(20)
    lib.time.scale(0)
    frames.frame(20)
    expect(seen).toEqual([
      [0, 0, 0],
      [20, 20, 20],
      [10, 30, 20],
      [0, 30, 20],
    ])
    expect(lib.clock.now).toBe(30)
  })
})

describe('the manual clock', () => {
  it('schedules nothing, and step runs one frame through the same path', () => {
    lib.config({ clock: 'manual' })
    const seen: number[][] = []
    lib.clock.add((dt, now, unscaled) => seen.push([dt, now, unscaled]), 'write')
    expect(frames.pending).toBe(0)
    expect(lib.clock.running).toBe(true)
    lib.time.scale(2)
    lib.clock.step(10)
    lib.clock.step(80)
    expect(seen).toEqual([
      [20, 20, 10],
      [100, 120, 50],
    ])
    expect(frames.pending).toBe(0)
  })

  it('runs nothing for a frame asked for before it went manual', () => {
    const gaps: number[] = []
    lib.clock.add((dt) => gaps.push(dt))
    lib.config({ clock: 'manual' })
    frames.frame()
    expect([gaps, frames.pending]).toEqual([[], 0])
  })

  it('hands anything still waiting back to the frame loop on the way to auto', () => {
    lib.config({ clock: 'manual' })
    const gaps: number[] = []
    lib.clock.add((dt) => gaps.push(dt))
    lib.clock.step(10)
    lib.config({ clock: 'auto' })
    expect(frames.pending).toBe(1)
    lib.config({ sound: true })
    expect(frames.pending).toBe(1)
    frames.frame(500)
    frames.frame(16)
    expect(gaps).toEqual([10, 0, 16])
  })

  it('cannot be stepped in auto mode: a warning, and nothing runs', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const callback = vi.fn()
    lib.clock.add(callback)
    lib.clock.step(16)
    lib.clock.step(16)
    expect(callback).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('subscribers changing during a frame', () => {
  it('skips one removed before its turn and still runs the rest', () => {
    const calls: string[] = []
    let removeSecond = () => {}
    lib.clock.add(() => {
      calls.push('first')
      removeSecond()
    })
    removeSecond = lib.clock.add(() => calls.push('second'))
    lib.clock.add(() => calls.push('third'))
    frames.frame()
    expect(calls).toEqual(['first', 'third'])
  })

  it('runs one added to a phase already under way from the next frame', () => {
    const calls: string[] = []
    lib.clock.add(() => {
      calls.push('adder')
      if (calls.length == 1) lib.clock.add(() => calls.push('added'))
    })
    frames.frame()
    expect(calls).toEqual(['adder'])
    frames.frame()
    expect(calls).toEqual(['adder', 'adder', 'added'])
  })

  it('keeps one loop when the only subscriber leaves and rejoins in the same frame', () => {
    const fn = () => {
      remove()
      remove = lib.clock.add(fn)
    }
    let remove = lib.clock.add(fn)
    frames.frame()
    expect(frames.pending).toBe(1)
    frames.frame()
    expect(frames.pending).toBe(1)
  })

  it('reports a throwing callback and carries on with the frame and the loop', () => {
    const report = vi.fn()
    Object.assign(globalThis, { reportError: report })
    const after = vi.fn()
    lib.clock.add(() => {
      throw new Error('broken subscriber')
    })
    lib.clock.add(after, 'write')
    frames.frame()
    frames.frame()
    expect(report).toHaveBeenCalledTimes(2)
    expect(after).toHaveBeenCalledTimes(2)
    expect(frames.pending).toBe(1)
  })
})
