// screenShake: seeded noise on both axes, its keyframe count from duration and freq, ending at rest, and its
// amplitude following intensity.
import { expect, it } from 'vitest'
import { screenShake } from '../../../../src/feedback/juices/screen/screenShake.js'
import { keyframesOf, numbersOf } from '../../../helpers/juice.js'

it('rattles on both axes in duration / 1000 x freq keyframes, the last at rest', () => {
  const { frames } = keyframesOf(screenShake)
  expect(frames).toHaveLength(Math.round(0.22 * 30))
  expect(frames.at(-1)).toEqual({})
  const [x, y] = numbersOf(frames[0])
  expect(Math.abs(x!)).toBeLessThanOrEqual(5)
  expect(Math.abs(y!)).toBeLessThanOrEqual(5)
})

it('repeats for a seed, and scales its amplitude by intensity', () => {
  const once = keyframesOf(screenShake, {}, { seed: 7 }).frames.map(numbersOf)
  const twice = keyframesOf(screenShake, {}, { seed: 7, intensity: 2 }).frames.map(numbersOf)
  expect(keyframesOf(screenShake, {}, { seed: 7 }).frames.map(numbersOf)).toEqual(once)
  expect(twice[0]![0]).toBeCloseTo(once[0]![0]! * 2)
  expect(twice[0]![1]).toBeCloseTo(once[0]![1]! * 2)
})
