// flicker: dips at its rate held to the flash limit, each booked with the limiter, stopping at the first the
// limiter refuses, and one dip ending at rest.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fakeAnimations, removeAnimationFakes } from '../../../helpers/fake-animation.js'
import { fresh } from '../../../helpers/fresh.js'
import { keyframesOf } from '../../../helpers/juice.js'

let lib: Awaited<ReturnType<typeof fresh>>
let flicker: typeof import('../../../../src/feedback/juices/appearance/flicker.js').flicker

beforeEach(async () => {
  fakeAnimations()
  lib = await fresh()
  // Loaded after the fresh modules, so it reads the same configuration and limiter as the test.
  flicker = (await import('../../../../src/feedback/juices/appearance/flicker.js')).flicker
})

afterEach(() => {
  removeAnimationFakes()
})

it('dips as often as its rate fits its duration, one dip repeated, low for its first half and ending at rest', () => {
  const { frames, options } = keyframesOf(flicker)
  expect(frames).toEqual([{ opacity: 0.3 }, { opacity: 0.3, offset: 0.5, easing: 'step-start' }, {}])
  expect(options).toEqual({ duration: 1000 / 3, iterations: 2 })
})

it('holds its rate to the flash limit, and not at a limit of 0', () => {
  expect(keyframesOf(flicker, { rate: 10, duration: 1000 }).options).toEqual({ duration: 1000 / 3, iterations: 3 })
  lib.config({ flashLimit: 0 })
  expect(keyframesOf(flicker, { rate: 10, duration: 1000 }).options).toEqual({ duration: 100, iterations: 10 })
})

it('books each later dip with the limiter and stops at the first it refuses', () => {
  lib.flash(0)
  lib.flash(0)
  expect(keyframesOf(flicker, { duration: 1000 }).options).toEqual({ duration: 1000 / 3, iterations: 2 })
  expect(lib.flash(500)).toBe(false)
})

it('dips once over its duration when that is shorter than one dip', () => {
  expect(keyframesOf(flicker, { duration: 200 }).options).toEqual({ duration: 200, iterations: 1 })
})

it('dips the same on every target it plays on together, and books each dip once', () => {
  const dips = [0, 1, 2].map((index) => keyframesOf(flicker, { duration: 1000 }, { index }).options?.iterations)
  expect(dips).toEqual([3, 3, 3])
})
