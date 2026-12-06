// fade: its opacity peak in each mode, and intensity leaving it alone.
import { expect, it } from 'vitest'
import { fade } from '../../../../src/feedback/juices/appearance/fade.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('pulses to its opacity at the attack and back to rest', () => {
  const { frames } = keyframesOf(fade, { to: 0.2 })
  expect(frames).toHaveLength(3)
  expect(frames[1]).toMatchObject({ opacity: 0.2, offset: 80 / 200 })
  expect(frames[2]).toEqual({})
})

it('fades in from its opacity in mode from, and out to it in mode to and in a hold', () => {
  expect(keyframesOf(fade, { to: 0, mode: 'from' }).frames).toEqual([{ opacity: 0 }, {}])
  expect(keyframesOf(fade, { to: 0, mode: 'to' }).frames).toEqual([{}, { opacity: 0 }])
  expect(keyframesOf(fade, { to: 0 }, { hold: true }).frames).toEqual([{}, { opacity: 0 }])
})

it('is not scaled by intensity', () => {
  expect(keyframesOf(fade, { to: 0.2 }, { intensity: 3 }).frames[1]).toMatchObject({ opacity: 0.2 })
})
