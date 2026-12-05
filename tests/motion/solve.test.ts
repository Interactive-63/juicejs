// The spring solver: each damping regime against hand-worked values, step agreement, velocity, settle time and clamping.
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SPRING_BOUNCE_MAX,
  SPRING_BOUNCE_MIN,
  SPRING_RESPONSE_MIN,
  type SpringSpec,
} from '../../src/core/spring-input.js'
import { SPRING_SETTLE_EPSILON, solveSpring } from '../../src/motion/solve.js'
import { settleTime, springAt } from '../../src/motion/spring.js'

const HAND_WORKED_TOLERANCE = 1e-12
const STEP_AGREEMENT_TOLERANCE = 1e-9
// The share of the settle time, counted from its end, in which the spring must still be outside the epsilon.
const SETTLE_LOOK_BACK = 0.95
const SETTLE_NEAR_ZERO_TOLERANCE = 0.05

// A response of 1000 ms gives omega = 2π, which keeps the hand-worked figures short.
const UNDERDAMPED: SpringSpec = { response: 1000, bounce: 0.4 }
const CRITICAL: SpringSpec = { response: 1000, bounce: 0 }
const OVERDAMPED: SpringSpec = { response: 1000, bounce: -0.25 }
const SLIDE_TO_CONFIRM: SpringSpec = { response: 376, bounce: 0.22 }

const REGIMES: [string, SpringSpec][] = [
  ['underdamped', UNDERDAMPED],
  ['critically damped', CRITICAL],
  ['overdamped', OVERDAMPED],
]

// Steps the solver from its own output across the given gaps, as the stepped spring does each frame.
function stepThrough(spec: SpringSpec, x0: number, v0: number, gaps: number[]) {
  let state = { x: x0, v: v0 }
  for (const gap of gaps) state = solveSpring(spec, state.x, state.v, gap)
  return state
}

// Uneven frame gaps between 4 and 40 ms from a fixed sequence, so the test repeats exactly.
function irregularGaps(count: number): number[] {
  let seed = 12345
  return Array.from({ length: count }, () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return 0.004 + (seed / 4294967296) * 0.036
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('damping regimes against hand-worked values', () => {
  it('underdamped: zeta 0.6, wd = 1.6π, read at wd·t = π/2', () => {
    const state = solveSpring(UNDERDAMPED, 1, 0, 0.3125)
    const decay = Math.exp(-0.375 * Math.PI)
    expect(Math.abs(state.x - 0.75 * decay)).toBeLessThan(HAND_WORKED_TOLERANCE)
    expect(Math.abs(state.v - -2.5 * Math.PI * decay)).toBeLessThan(HAND_WORKED_TOLERANCE)
  })

  it('critically damped: read at omega·t = π/2', () => {
    const state = solveSpring(CRITICAL, 1, 0, 0.25)
    const decay = Math.exp(-Math.PI / 2)
    expect(Math.abs(state.x - decay * (1 + Math.PI / 2))).toBeLessThan(HAND_WORKED_TOLERANCE)
    expect(Math.abs(state.v - -Math.PI * Math.PI * decay)).toBeLessThan(HAND_WORKED_TOLERANCE)
  })

  it('overdamped: zeta 1.25, roots -π and -4π', () => {
    const state = solveSpring(OVERDAMPED, 1, 0, 0.25)
    const slow = Math.exp(-Math.PI / 4)
    const fast = Math.exp(-Math.PI)
    expect(Math.abs(state.x - ((4 / 3) * slow - (1 / 3) * fast))).toBeLessThan(HAND_WORKED_TOLERANCE)
    expect(Math.abs(state.v - ((4 * Math.PI) / 3) * (fast - slow))).toBeLessThan(HAND_WORKED_TOLERANCE)
  })
})

describe('stepped and closed form agree', () => {
  const cases: [string, number[]][] = [
    ['60 frames a second', Array<number>(60).fill(1 / 60)],
    ['120 frames a second', Array<number>(120).fill(1 / 120)],
    ['irregular gaps', irregularGaps(50)],
  ]

  for (const [regime, spec] of REGIMES) {
    for (const [label, gaps] of cases) {
      it(`${regime} at ${label}`, () => {
        const total = gaps.reduce((sum, gap) => sum + gap, 0)
        const stepped = stepThrough(spec, 1, -3, gaps)
        const closed = solveSpring(spec, 1, -3, total)
        expect(Math.abs(stepped.x - closed.x)).toBeLessThan(STEP_AGREEMENT_TOLERANCE)
        expect(Math.abs(stepped.v - closed.v)).toBeLessThan(STEP_AGREEMENT_TOLERANCE)
      })
    }
  }
})

describe('velocity and overshoot', () => {
  it('starts at the given velocity and moves with it', () => {
    for (const [, spec] of REGIMES) {
      expect(solveSpring(spec, 0, 5, 0)).toEqual({ x: 0, v: 5 })
      expect(solveSpring(spec, 0, 5, 0.0001).x).toBeCloseTo(0.0005, 6)
    }
    expect(springAt(CRITICAL, 10, 0, 0, 5)).toBeGreaterThan(0)
    expect(springAt(CRITICAL, 10, 0, 0, -5)).toBeLessThan(0)
  })

  it('an underdamped spring passes its target and a critically damped one does not', () => {
    const lowest = (spec: SpringSpec) =>
      Math.min(...Array.from({ length: 2000 }, (_, ms) => solveSpring(spec, 1, 0, ms / 1000).x))
    expect(lowest(UNDERDAMPED)).toBeLessThan(0)
    expect(lowest(CRITICAL)).toBeGreaterThanOrEqual(0)
  })
})

describe('settle time', () => {
  it('is inside the epsilon from the settle time on, and outside it just before', () => {
    const specs = [SLIDE_TO_CONFIRM, UNDERDAMPED, CRITICAL, OVERDAMPED, { response: 376, bounce: 0.9 }]
    for (const spec of specs) {
      const settle = settleTime(spec)
      for (let ms = settle; ms < settle * 3; ms += 1) {
        expect(Math.abs(springAt(spec, ms) - 1)).toBeLessThan(SPRING_SETTLE_EPSILON)
      }
      let furthest = 0
      for (let ms = settle * SETTLE_LOOK_BACK; ms < settle; ms += 0.1) {
        furthest = Math.max(furthest, Math.abs(springAt(spec, ms) - 1))
      }
      expect(furthest).toBeGreaterThanOrEqual(SPRING_SETTLE_EPSILON)
    }
  })

  it('changes smoothly as bounce leaves zero', () => {
    // A closed-form shortcut once put a spring with a trace of bounce a quarter short of one with none.
    const none = settleTime({ response: 376, bounce: 0 })
    const trace = settleTime({ response: 376, bounce: 0.01 })
    expect(Math.abs(trace - none) / none).toBeLessThan(SETTLE_NEAR_ZERO_TOLERANCE)
  })

  it('is zero for a spring already at rest on its target', () => {
    expect(settleTime(CRITICAL, 1, 1)).toBe(0)
  })
})

describe('out-of-range values', () => {
  it('are clamped with one warning, never thrown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const high = solveSpring({ response: 1, bounce: 5 }, 1, 0, 0.01)
    solveSpring({ response: 1, bounce: 5 }, 1, 0, 0.02)
    expect(high).toEqual(solveSpring({ response: SPRING_RESPONSE_MIN, bounce: SPRING_BOUNCE_MAX }, 1, 0, 0.01))
    expect(warn).toHaveBeenCalledTimes(1)

    const low = solveSpring({ response: 300, bounce: -7 }, 1, 0, 0.01)
    expect(low).toEqual(solveSpring({ response: 300, bounce: SPRING_BOUNCE_MIN }, 1, 0, 0.01))
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
