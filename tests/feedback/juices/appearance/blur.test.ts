// blur: a blur peak in px that follows intensity.
import { expect, it } from 'vitest'
import { blur } from '../../../../src/feedback/juices/appearance/blur.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('blurs by its amount at the attack, scaled by intensity, and comes back to rest', () => {
  expect(keyframesOf(blur).frames[1]).toMatchObject({ filter: 'blur(4px)', offset: 80 / 250 })
  expect(keyframesOf(blur, { amount: 3 }, { intensity: 2 }).frames[1]).toMatchObject({ filter: 'blur(6px)' })
  expect(keyframesOf(blur).frames[2]).toEqual({})
})
