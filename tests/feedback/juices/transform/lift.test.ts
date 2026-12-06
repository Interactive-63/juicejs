// lift: a peak that raises and grows the target, intensity on both, and each mode.
import { expect, it } from 'vitest'
import { lift } from '../../../../src/feedback/juices/transform/lift.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('rests, peaks at the attack raised and grown, and rests again', () => {
  const { frames } = keyframesOf(lift)
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'translate(0px,-2px) scale(1.02)', offset: 80 / 200 })
  expect(frames[2]).toEqual({})
})

it('scales y and amount with intensity', () => {
  expect(keyframesOf(lift, {}, { intensity: 2 }).frames[1]!.transform).toBe('translate(0px,-4px) scale(1.04)')
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'translate(0px,-2px) scale(1.02)' }
  expect(keyframesOf(lift, { mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(lift, { mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(lift, {}, { hold: true }).frames).toEqual([{}, peak])
})
