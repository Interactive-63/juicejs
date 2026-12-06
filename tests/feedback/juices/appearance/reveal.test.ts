// reveal: the clip for each side and the centre, written out at both ends, mode to and a hold, and the
// fade under reduced motion.
import { expect, it } from 'vitest'
import { reveal } from '../../../../src/feedback/juices/appearance/reveal.js'
import { keyframesOf } from '../../../helpers/juice.js'

const SHOWN = { clipPath: 'inset(0)' }

it.each([
  ['left', 'inset(0 100% 0 0)'],
  ['right', 'inset(0 0 0 100%)'],
  ['top', 'inset(0 0 100% 0)'],
  ['bottom', 'inset(100% 0 0 0)'],
  ['center', 'inset(50%)'],
])('opens from %s, fully clipped to the whole box', (from, hidden) => {
  expect(keyframesOf(reveal, { from }).frames).toEqual([{ clipPath: hidden }, SHOWN])
})

it('closes towards its side in mode to and in a hold', () => {
  const closed = [SHOWN, { clipPath: 'inset(0 100% 0 0)' }]
  expect(keyframesOf(reveal, { mode: 'to' }).frames).toEqual(closed)
  expect(keyframesOf(reveal, {}, { hold: true }).frames).toEqual(closed)
})

it('fades under reduced motion', () => {
  expect(keyframesOf(reveal, {}, { reduced: true }).frames).toEqual([{ opacity: 0 }, {}])
  expect(keyframesOf(reveal, { mode: 'to' }, { reduced: true }).frames).toEqual([{}, { opacity: 0 }])
})
