// rotate: its pulse keyframes, intensity on the angle, and each mode.
import { expect, it } from 'vitest'
import { rotate } from '../../../../src/feedback/juices/transform/rotate.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('rests, peaks at the attack with the rotation, and rests again', () => {
  const { frames } = keyframesOf(rotate)
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'rotate(8deg)', offset: 80 / 300 })
  expect(frames[2]).toEqual({})
})

it('scales the angle with intensity', () => {
  expect(keyframesOf(rotate, { angle: -6 }, { intensity: 1.5 }).frames[1]!.transform).toBe('rotate(-9deg)')
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'rotate(8deg)' }
  expect(keyframesOf(rotate, { mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(rotate, { mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(rotate, {}, { hold: true }).frames).toEqual([{}, peak])
})
