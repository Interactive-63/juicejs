// draw: one dash moved along the line in from its start or out through its far end, both ends hidden, the
// shape's own pathLength, the fade under reduced motion, and nothing for an element that is not a shape.
import { afterEach, expect, it, vi } from 'vitest'
import { draw } from '../../../../src/feedback/juices/appearance/draw.js'
import { keyframesOf } from '../../../helpers/juice.js'

const LENGTH = 120
const PAST = 1.01

// A stand-in SVG shape of the given measured length, with a pathLength attribute when given one.
function shape(pathLength = 0) {
  return { getTotalLength: () => LENGTH, pathLength: { baseVal: pathLength } }
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('draws the line in from before its start: a dash its length, a gap twice that, the offset running to 0', () => {
  const { frames, options } = keyframesOf(draw, {}, { el: shape() })
  const dash = `${LENGTH} ${LENGTH * 2}`
  expect(frames).toEqual([
    { strokeDasharray: dash, strokeDashoffset: LENGTH * PAST },
    { strokeDasharray: dash, strokeDashoffset: 0 },
  ])
  expect(options).toBeUndefined()
})

it('runs the line out through its far end in half the duration, in mode to and in a hold', () => {
  for (const run of [keyframesOf(draw, { mode: 'to' }, { el: shape() }), keyframesOf(draw, {}, { el: shape(), hold: true })]) {
    expect(run.frames.map((frame) => frame.strokeDashoffset)).toEqual([0, -LENGTH * PAST])
    expect(run.options).toEqual({ duration: 180 })
  }
})

it("takes the shape's own pathLength when it has one", () => {
  expect(keyframesOf(draw, {}, { el: shape(1) }).frames[0]).toEqual({ strokeDasharray: '1 2', strokeDashoffset: PAST })
})

it('fades in, or out in half the duration, under reduced motion', () => {
  expect(keyframesOf(draw, {}, { el: shape(), reduced: true }).frames).toEqual([{ opacity: 0 }, {}])
  const out = keyframesOf(draw, { mode: 'to' }, { el: shape(), reduced: true })
  expect(out.frames).toEqual([{}, { opacity: 0 }])
  expect(out.options).toEqual({ duration: 180 })
})

it('does nothing on an element that is not a shape, with one warning naming the way to reach its shapes', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const run = keyframesOf(draw, {}, { el: { tagName: 'svg' } })
  expect(run.handle).toBeUndefined()
  expect(run.frames).toEqual([])
  expect(warn).toHaveBeenCalledTimes(1)
  expect(String(warn.mock.calls[0]![0])).toContain('target:within:path')
})
