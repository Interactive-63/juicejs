// shake: the decaying sine on x and y, seeded noise on both, ending at rest on every axis, repeatable from a
// seed, intensity on amp and rot, and mode ignored.
import { expect, it } from 'vitest'
import { shake } from '../../../../src/feedback/juices/transform/shake.js'
import { keyframesOf, numbersOf } from '../../../helpers/juice.js'

it('on x, samples cycles x 4 + 1 keyframes, peaks alternating and shrinking, eased between', () => {
  const { frames } = keyframesOf(shake)
  expect(frames).toHaveLength(13)
  const xs = frames.slice(0, -1).map((frame) => numbersOf(frame)[0]!)
  expect(xs[0]).toBe(0)
  expect(xs[1]).toBeCloseTo(6 * (11 / 12) ** 2, 9)
  expect(xs[3]).toBeCloseTo(-6 * (9 / 12) ** 2, 9)
  expect(xs.filter((_, i) => i % 2 == 0).every((x) => Object.is(Math.abs(x), 0))).toBe(true)
  expect(frames.slice(0, -1).every((frame) => frame.easing == 'ease-in-out')).toBe(true)
})

it('moves only y on y', () => {
  const { frames } = keyframesOf(shake, { axis: 'y' })
  expect(numbersOf(frames[1])[0]).toBe(0)
  expect(numbersOf(frames[1])[1]).toBeCloseTo(6 * (11 / 12) ** 2, 9)
})

it('on both, gives duration / 1000 x freq keyframes of seeded noise inside the envelope, linear between', () => {
  const { frames } = keyframesOf(shake, { axis: 'both', rot: 3 })
  expect(frames).toHaveLength(9)
  frames.slice(0, -1).forEach((frame, i) => {
    const envelope = (1 - i / 8) ** 2
    const [x, y, r] = numbersOf(frame)
    expect(Math.abs(x!)).toBeLessThanOrEqual(6 * envelope)
    expect(Math.abs(y!)).toBeLessThanOrEqual(6 * envelope)
    expect(Math.abs(r!)).toBeLessThanOrEqual(3 * envelope)
    expect(frame.easing).toBeUndefined()
  })
})

it('ends at rest on every axis setting', () => {
  for (const axis of ['x', 'y', 'both']) {
    for (const cycles of [1, 2.5, 3]) expect(keyframesOf(shake, { axis, cycles }).frames.at(-1)).toEqual({})
  }
})

it('gives the same noise for the same seed, and different noise for another', () => {
  const one = keyframesOf(shake, { axis: 'both' }, { seed: 42 }).frames
  expect(keyframesOf(shake, { axis: 'both' }, { seed: 42 }).frames).toEqual(one)
  expect(keyframesOf(shake, { axis: 'both' }, { seed: 43 }).frames).not.toEqual(one)
})

it('scales amp and rot with intensity', () => {
  const [x, , r] = numbersOf(keyframesOf(shake, { rot: 2 }, { intensity: 2 }).frames[1])
  expect(x).toBeCloseTo(12 * (11 / 12) ** 2, 9)
  expect(r).toBeCloseTo(4 * (11 / 12) ** 2, 9)
})

it('plays the same shape in every mode', () => {
  const pulse = keyframesOf(shake).frames
  expect(keyframesOf(shake, { mode: 'to' }).frames).toEqual(pulse)
  expect(keyframesOf(shake, {}, { hold: true }).frames).toEqual(pulse)
})
