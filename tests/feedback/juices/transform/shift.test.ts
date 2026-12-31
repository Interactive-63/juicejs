// shift: its pulse keyframes, intensity on x and y, a value with its own unit, and each mode.
import { expect, it } from 'vitest'
import { shift } from '../../../../src/feedback/juices/transform/shift.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('rests, peaks at the attack with the translate, and rests again', () => {
  const { frames } = keyframesOf(shift, { x: 12, y: -4 })
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'translate(12px,-4px)', offset: 80 / 300, easing: 'ease-out' })
  expect(frames[2]).toEqual({})
})

it('scales x and y with intensity, and uses a value with its own unit as written', () => {
  expect(keyframesOf(shift, { x: 12, y: -4 }, { intensity: 2 }).frames[1]!.transform).toBe('translate(24px,-8px)')
  expect(keyframesOf(shift, { x: '100%', y: 3 }, { intensity: 2 }).frames[1]!.transform).toBe('translate(100%,6px)')
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'translate(5px,0px)' }
  expect(keyframesOf(shift, { x: 5, mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(shift, { x: 5, mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(shift, { x: 5 }, { hold: true }).frames).toEqual([{}, peak])
})

it('cuts a distance given as text to the reduced share under less motion, and leaves a number alone', () => {
  const { frames } = keyframesOf(shift, { x: '100%', y: 8 }, { reduced: true })
  expect(frames[1]!.transform).toBe('translate(calc(100% * 0.25),2px)')
})
