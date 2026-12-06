// squash: the squash, stretch and settle on each axis, each anchor, intensity, and mode ignored.
import { expect, it } from 'vitest'
import { squash } from '../../../../src/feedback/juices/transform/squash.js'
import { keyframesOf, numbersOf } from '../../../helpers/juice.js'

const HEIGHT = 80

it('squashes at 30%, stretches at 60%, settles at 80% and rests at the end, on y by default', () => {
  const { frames } = keyframesOf(squash, { amount: 0.3 })
  expect(frames).toHaveLength(4)
  expect(frames.map((frame) => frame.offset)).toEqual([0.3, 0.6, 0.8, undefined])
  expect(frames.slice(0, 3).map((frame) => numbersOf(frame).slice(1))).toEqual([
    [1.3, 0.7],
    [0.85, 1.15],
    [1 + 0.05, 1 - 0.05],
  ])
  expect(frames[3]).toEqual({})
})

it('swaps the factors on x', () => {
  const { frames } = keyframesOf(squash, { amount: 0.2, axis: 'x' })
  expect(numbersOf(frames[0]).slice(1)).toEqual([0.8, 1.2])
})

it('moves nothing and measures nothing about the centre', () => {
  let measured = 0
  const run = keyframesOf(squash, { amount: 0.2 })
  const el = { get offsetHeight() { return measured++, HEIGHT } }
  const frames: Keyframe[][] = []
  squash.play({ hold: false, el, animate: (keyframes: Keyframe[]) => frames.push(keyframes) } as never, run.p as never)
  expect(measured).toBe(0)
  expect(frames[0]!.slice(0, 3).map((frame) => numbersOf(frame)[0])).toEqual([0, 0, 0])
})

it('keeps the bottom or the top edge in place by moving half the height change', () => {
  const bottom = keyframesOf(squash, { amount: 0.2, anchor: 'bottom' }, { height: HEIGHT }).frames
  const top = keyframesOf(squash, { amount: 0.2, anchor: 'top' }, { height: HEIGHT }).frames
  // At the squash the height is 0.8 of itself: the bottom edge would rise 8 px, the top would fall 8 px.
  expect(numbersOf(bottom[0])[0]).toBeCloseTo(8, 9)
  expect(numbersOf(top[0])[0]).toBeCloseTo(-8, 9)
  expect(numbersOf(bottom[1])[0]).toBeCloseTo(-4, 9)
})

it('scales the amount with intensity', () => {
  expect(numbersOf(keyframesOf(squash, { amount: 0.1 }, { intensity: 2 }).frames[0]).slice(1)).toEqual([1.2, 0.8])
})

it('plays the same shape in every mode', () => {
  const pulse = keyframesOf(squash).frames
  expect(keyframesOf(squash, { mode: 'from' }).frames).toEqual(pulse)
  expect(keyframesOf(squash, { mode: 'to' }).frames).toEqual(pulse)
})
