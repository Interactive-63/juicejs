// scale: its pulse keyframes, the per-axis amounts, intensity on every amount, and each mode.
import { expect, it } from 'vitest'
import { scale } from '../../../../src/feedback/juices/transform/scale.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('rests, peaks at the attack with the same scale on both axes, and rests again', () => {
  const { frames } = keyframesOf(scale)
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'scale(1.1,1.1)', offset: 80 / 300 })
  expect(frames[2]).toEqual({})
})

it('takes x and y as per-axis amounts, each falling back to amount', () => {
  expect(keyframesOf(scale, { x: 0.3 }).frames[1]!.transform).toBe('scale(1.3,1.1)')
  expect(keyframesOf(scale, { amount: 0.2, y: -0.5 }).frames[1]!.transform).toBe('scale(1.2,0.5)')
})

it('scales amount, x and y with intensity', () => {
  expect(keyframesOf(scale, { amount: 0.1 }, { intensity: 2 }).frames[1]!.transform).toBe('scale(1.2,1.2)')
  expect(keyframesOf(scale, { x: 0.25, y: 0.5 }, { intensity: 2 }).frames[1]!.transform).toBe('scale(1.5,2)')
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'scale(1.1,1.1)' }
  expect(keyframesOf(scale, { mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(scale, { mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(scale, {}, { hold: true }).frames).toEqual([{}, peak])
})
