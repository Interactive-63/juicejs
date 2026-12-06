// glow: a drop shadow of the given size and colour, its size following intensity.
import { expect, it } from 'vitest'
import { glow } from '../../../../src/feedback/juices/appearance/glow.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('glows in the text colour by default, its size scaled by intensity, and comes back to rest', () => {
  expect(keyframesOf(glow).frames[1]).toMatchObject({ filter: 'drop-shadow(0 0 16px currentColor)' })
  expect(keyframesOf(glow, { size: 10, color: '#f90' }, { intensity: 1.5 }).frames[1]).toMatchObject({
    filter: 'drop-shadow(0 0 15px #f90)',
  })
  expect(keyframesOf(glow).frames[2]).toEqual({})
})
