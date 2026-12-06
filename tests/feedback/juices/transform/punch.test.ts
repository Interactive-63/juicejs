// punch: a translate peak whose fall is its spring, with the duration taken from the spring's settle time.
import { expect, it } from 'vitest'
import { ease } from '../../../../src/feedback/ease.js'
import { punch } from '../../../../src/feedback/juices/transform/punch.js'
import { keyframesOf } from '../../../helpers/juice.js'

const SETTLE = ease('spring(257, 0.63)')[1]!

it('rests, peaks at the attack, and falls on its spring for the settle time', () => {
  const { frames, p } = keyframesOf(punch)
  expect(p.duration).toBeCloseTo(SETTLE + 50, 9)
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'translate(0px,6px)', easing: 'spring(257, 0.63)' })
  expect(frames[1]!.offset).toBeCloseTo(50 / (SETTLE + 50), 12)
  expect(frames[2]).toEqual({})
})

it('scales x and y with intensity', () => {
  expect(keyframesOf(punch, { x: -3, y: 8 }, { intensity: 0.5 }).frames[1]!.transform).toBe('translate(-1.5px,4px)')
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'translate(0px,6px)' }
  expect(keyframesOf(punch, { mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(punch, { mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(punch, {}, { hold: true }).frames).toEqual([{}, peak])
})
