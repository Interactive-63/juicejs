// flash: a brightness peak that follows intensity.
import { expect, it } from 'vitest'
import { flash } from '../../../../src/feedback/juices/appearance/flash.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('brightens by its amount at the attack and comes back to rest', () => {
  const { frames } = keyframesOf(flash)
  expect(frames[1]).toMatchObject({ filter: 'brightness(1.8)', offset: 30 / 220 })
  expect(frames[2]).toEqual({})
})

it('scales its amount by intensity', () => {
  expect(keyframesOf(flash, { amount: 0.5 }, { intensity: 2 }).frames[1]).toMatchObject({ filter: 'brightness(2)' })
})
