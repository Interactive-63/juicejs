// The baked spring easing: its shape, its sampling and cap, its accuracy against the closed form, and the cache.
import { describe, expect, it } from 'vitest'
import { bakeSpring } from '../../../src/feedback/bake/spring.js'
import type { SpringSpec } from '../../../src/core/spring-input.js'
import { springAt } from '../../../src/motion/spring.js'

// Intervals sampled for each response period, the most for any spring, and the largest gap allowed between
// the baked easing and the closed form, as a share of the travel.
const SAMPLES_PER_RESPONSE = 48
const MAX_SAMPLES = 200
const BAKE_MAX_ERROR = 0.0025

const SLIDE_TO_CONFIRM: SpringSpec = { response: 376, bounce: 0.22 }
const NO_BOUNCE: SpringSpec = { response: 300, bounce: 0 }

// The stops of a linear() easing, as numbers.
function stopsOf(easing: string): number[] {
  return easing.slice('linear('.length, -1).split(',').map(Number)
}

// The easing's value at a progress from 0 to 1, read the way a browser does: straight lines between evenly spaced stops.
function easingAt(stops: number[], progress: number): number {
  const position = progress * (stops.length - 1)
  const index = Math.min(Math.floor(position), stops.length - 2)
  const from = stops[index] as number
  const to = stops[index + 1] as number
  return from + (to - from) * (position - index)
}

describe('bakeSpring', () => {
  it('starts at 0 and ends at 1', () => {
    for (const spec of [SLIDE_TO_CONFIRM, NO_BOUNCE]) {
      const { easing } = bakeSpring(spec)
      expect(easing.startsWith('linear(0,')).toBe(true)
      expect(easing.endsWith(',1)')).toBe(true)
    }
  })

  it('rises above 1 for an underdamped spring and never for one with no bounce', () => {
    expect(Math.max(...stopsOf(bakeSpring(SLIDE_TO_CONFIRM).easing))).toBeGreaterThan(1)
    expect(Math.max(...stopsOf(bakeSpring(NO_BOUNCE).easing))).toBeLessThanOrEqual(1)
  })

  it('samples 48 intervals for each response period it takes to settle, capped at 200', () => {
    for (const bounce of [-1, 0, 0.22, 0.7, 0.9]) {
      const { easing, duration } = bakeSpring({ response: 376, bounce })
      const intervals = Math.min(Math.ceil((SAMPLES_PER_RESPONSE * duration) / 376), MAX_SAMPLES)
      expect(stopsOf(easing)).toHaveLength(intervals + 1)
    }
    expect(stopsOf(bakeSpring({ response: 376, bounce: 0.9 }).easing)).toHaveLength(MAX_SAMPLES + 1)
  })

  it('follows the closed form across its whole duration to within 0.25% of the travel, at bounce 0.22 and 0.7', () => {
    for (const spec of [SLIDE_TO_CONFIRM, { response: 376, bounce: 0.7 }]) {
      const { easing, duration } = bakeSpring(spec)
      const stops = stopsOf(easing)
      let worst = 0
      for (let progress = 0; progress <= 1; progress += 0.0005) {
        const gap = Math.abs(easingAt(stops, progress) - springAt(spec, progress * duration))
        worst = Math.max(worst, gap)
      }
      expect(worst).toBeLessThan(BAKE_MAX_ERROR)
    }
  })

  it('returns the cached result for the same spring', () => {
    expect(bakeSpring({ response: 376, bounce: 0.22 })).toBe(bakeSpring({ response: 376, bounce: 0.22 }))
  })
})
