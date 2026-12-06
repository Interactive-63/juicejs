// pop: a scale peak whose fall is its spring, with the duration taken from the spring's settle time.
import { expect, it } from 'vitest'
import { ease } from '../../../../src/feedback/ease.js'
import { pop } from '../../../../src/feedback/juices/transform/pop.js'
import { keyframesOf } from '../../../helpers/juice.js'

const SETTLE = ease('spring(281, 0.66)')[1]!

it('rests, peaks at the attack, and falls on its spring for the settle time', () => {
  const { frames, p } = keyframesOf(pop)
  expect(p.duration).toBeCloseTo(SETTLE + 60, 9)
  expect(frames).toHaveLength(3)
  expect(frames[0]).toEqual({ easing: 'ease-out' })
  expect(frames[1]).toMatchObject({ transform: 'scale(1.12)', easing: 'spring(281, 0.66)' })
  expect(frames[1]!.offset).toBeCloseTo(60 / (SETTLE + 60), 12)
  expect(frames[2]).toEqual({})
})

it('scales the amount with intensity', () => {
  expect(keyframesOf(pop, { amount: 0.1 }, { intensity: 3 }).frames[1]!.transform).toBe(`scale(${1 + 0.1 * 3})`)
})

it('goes peak to rest in from, rest to peak in to and in a hold', () => {
  const peak = { transform: 'scale(1.12)' }
  expect(keyframesOf(pop, { mode: 'from' }).frames).toEqual([peak, {}])
  expect(keyframesOf(pop, { mode: 'to' }).frames).toEqual([{}, peak])
  expect(keyframesOf(pop, {}, { hold: true }).frames).toEqual([{}, peak])
})
