// Intent's functions: the velocity window, the stale rule and the minimum span; where a release is projected;
// and resistance past a limit against the feel reference's own formula.
import { afterEach, describe, expect, it } from 'vitest'
import { feel } from '../../src/core/feel.js'
import { project, resist, velocity, VELOCITY_STALE, VELOCITY_WINDOW } from '../../src/intent/velocity.js'

// The feel reference's band(): how far a strip dragged `over` px past its end is shown, for a view `dim` wide.
const band = (over: number, give: number, dim: number) => (1 - 1 / ((over * give) / dim + 1)) * dim

afterEach(() => {
  delete (globalThis as Record<string, unknown>).document
})

describe('velocity', () => {
  it('reads the slope from the oldest sample in the window to the newest, in px a second', () => {
    const tracker = velocity()
    tracker.add(0, 0, 1000)
    tracker.add(10, -5, 1010)
    tracker.add(40, -20, 1040)
    expect(tracker.get(1040)).toEqual({ x: 1000, y: -500 })
  })

  it('drops samples older than the window behind the newest', () => {
    const tracker = velocity()
    tracker.add(-500, 0, 1000)
    tracker.add(0, 0, 1000 + VELOCITY_WINDOW + 1)
    tracker.add(20, 0, 1000 + VELOCITY_WINDOW + 21)
    expect(tracker.get(1000 + VELOCITY_WINDOW + 21).x).toBeCloseTo(1000)
  })

  it('reads zero when the newest sample is stale: a hand that paused before letting go throws nothing', () => {
    const tracker = velocity()
    tracker.add(0, 0, 1000)
    tracker.add(50, 0, 1020)
    expect(tracker.get(1020 + VELOCITY_STALE).x).toBeGreaterThan(0)
    expect(tracker.get(1020 + VELOCITY_STALE + 1)).toEqual({ x: 0, y: 0 })
  })

  it('judges staleness against the animation timeline by default', () => {
    const tracker = velocity()
    tracker.add(0, 0, 1000)
    tracker.add(50, 0, 1020)
    ;(globalThis as Record<string, unknown>).document = { timeline: { currentTime: 1100 } }
    expect(tracker.get()).toEqual({ x: 0, y: 0 })
    ;(globalThis as Record<string, unknown>).document = { timeline: { currentTime: 1030 } }
    expect(tracker.get().x).toBeCloseTo(2500)
  })

  it('reads zero from one sample, or from samples less than the minimum span apart', () => {
    const tracker = velocity()
    tracker.add(0, 0, 1000)
    expect(tracker.get(1000)).toEqual({ x: 0, y: 0 })
    tracker.add(30, 0, 1004)
    expect(tracker.get(1004)).toEqual({ x: 0, y: 0 })
  })

  it('starts again after reset', () => {
    const tracker = velocity()
    tracker.add(0, 0, 1000)
    tracker.add(100, 0, 1050)
    tracker.reset()
    expect(tracker.get(1050)).toEqual({ x: 0, y: 0 })
  })
})

describe('project', () => {
  it('adds the distance the speed covers in the coast time', () => {
    expect(project(100, 1000, 250)).toBe(350)
    expect(project(100, -400, 100)).toBe(60)
  })

  it('takes the coast from the live feel set', () => {
    feel({ coast: 220 })
    expect(project(0, 1000)).toBeCloseTo(220)
  })
})

describe('resist', () => {
  it('matches the feel reference at three distances past the limit', () => {
    for (const over of [30, 100, 300]) expect(resist(over, 300, 0.73)).toBeCloseTo(band(over, 0.73, 300), 9)
    expect(resist(100, 300, 0.73)).toBeCloseTo(58.713, 3)
  })

  it('shows nothing at the limit and keeps the sign past the other end', () => {
    expect(resist(0, 300, 0.73)).toBe(0)
    expect(resist(-100, 300, 0.73)).toBeCloseTo(-band(100, 0.73, 300), 9)
  })

  it('takes give from the live feel set, and shows nothing for a track with no length', () => {
    feel({ give: 0.73 })
    expect(resist(100, 300)).toBeCloseTo(band(100, 0.73, 300), 9)
    expect(resist(100, 0)).toBe(0)
  })
})
