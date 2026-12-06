// wiggle: a rotation sine that dies away or, without decay, keeps its amplitude; intensity on the angle; mode ignored.
import { expect, it } from 'vitest'
import { wiggle } from '../../../../src/feedback/juices/transform/wiggle.js'
import { keyframesOf, numbersOf } from '../../../helpers/juice.js'

it('samples cycles x 4 + 1 keyframes of rotation, shrinking to rest', () => {
  const { frames } = keyframesOf(wiggle)
  expect(frames).toHaveLength(9)
  expect(numbersOf(frames[1])[0]).toBeCloseTo(4 * (7 / 8) ** 2, 9)
  expect(numbersOf(frames[3])[0]).toBeCloseTo(-4 * (5 / 8) ** 2, 9)
  expect(frames.at(-1)).toEqual({})
})

it('keeps a constant amplitude without decay, and still ends at rest', () => {
  const { frames } = keyframesOf(wiggle, { decay: false, cycles: 2.25 })
  expect(frames.slice(0, -1).map((frame) => Math.abs(numbersOf(frame)[0]!))).toEqual([0, 4, 0, 4, 0, 4, 0, 4, 0])
  expect(frames.at(-1)).toEqual({})
})

it('scales the angle with intensity', () => {
  expect(numbersOf(keyframesOf(wiggle, { decay: false }, { intensity: 2 }).frames[1])[0]).toBe(8)
})

it('plays the same shape in every mode', () => {
  const pulse = keyframesOf(wiggle).frames
  expect(keyframesOf(wiggle, { mode: 'from' }).frames).toEqual(pulse)
  expect(keyframesOf(wiggle, {}, { hold: true }).frames).toEqual(pulse)
})
