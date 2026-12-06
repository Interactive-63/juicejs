// tint: the colour on the named property, under the name a keyframe takes.
import { expect, it } from 'vitest'
import { tint } from '../../../../src/feedback/juices/appearance/tint.js'
import { keyframesOf } from '../../../helpers/juice.js'

it('pulses the background colour by default, and back to rest', () => {
  const { frames } = keyframesOf(tint, { color: 'red' })
  expect(frames[1]).toMatchObject({ backgroundColor: 'red', offset: 40 / 300 })
  expect(frames[2]).toEqual({})
})

it('writes a hyphenated property as a keyframe takes it, and a single word as it is', () => {
  expect(keyframesOf(tint, { property: 'outline-color' }).frames[1]).toMatchObject({ outlineColor: '#fff' })
  expect(keyframesOf(tint, { property: 'stroke' }).frames[1]).toMatchObject({ stroke: '#fff' })
})
