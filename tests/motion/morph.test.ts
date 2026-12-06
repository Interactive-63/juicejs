// become's geometry: channels that draw one box over another for a centre and a corner origin, the correction for
// a named element inside a moving one (checked by composing the two drawings), and speeds both ways.
import { describe, expect, it } from 'vitest'
import { boxSpeed, carried, drawn, morph, morphSpeed, nested, type Box, type Morph, type Origin } from '../../src/motion/morph.js'

const CARD: Box = { left: 20, top: 30, width: 160, height: 100 }
const PAGE: Box = { left: 220, top: 40, width: 480, height: 360 }
const CENTRE = (box: Box): Origin => [box.width / 2, box.height / 2]

// Where a point lands when an element resting at `rest` is drawn with the channels about its origin, as the browser
// applies translate and scale about the transform origin.
function apply(rest: Box, [ox, oy]: Origin, [x, y, sx, sy]: Morph, [px, py]: [number, number]): [number, number] {
  const cx = rest.left + ox
  const cy = rest.top + oy
  return [cx + x + (px - cx) * sx, cy + y + (py - cy) * sy]
}

// The box a drawing gives, from its top-left and bottom-right corners.
function boxOf(corners: [number, number][]): Box {
  const [[l, t], [r, b]] = corners as [[number, number], [number, number]]
  return { left: l, top: t, width: r - l, height: b - t }
}

// Expects two boxes to agree on every side.
function expectBox(actual: Box, expected: Box): void {
  for (const side of ['left', 'top', 'width', 'height'] as const) expect(actual[side]).toBeCloseTo(expected[side], 9)
}

describe('morph and drawn', () => {
  it('draws a resting box over another for a centre origin', () => {
    const channels = morph(PAGE, CARD, CENTRE(PAGE))
    expect(channels[2]).toBeCloseTo(160 / 480, 12)
    expect(channels[3]).toBeCloseTo(100 / 360, 12)
    // The centre goes straight to the other centre.
    expect(channels[0]).toBeCloseTo(100 - 460, 9)
    expect(channels[1]).toBeCloseTo(80 - 220, 9)
    expectBox(drawn(PAGE, CENTRE(PAGE), channels), CARD)
    expectBox(boxOf([apply(PAGE, CENTRE(PAGE), channels, [220, 40]), apply(PAGE, CENTRE(PAGE), channels, [700, 400])]), CARD)
  })

  it('draws a resting box over another for a corner origin', () => {
    const corner: Origin = [0, 0]
    const channels = morph(PAGE, CARD, corner)
    expect(channels.slice(0, 2)).toEqual([-200, -10])
    expectBox(drawn(PAGE, corner, channels), CARD)
    expectBox(boxOf([apply(PAGE, corner, channels, [220, 40]), apply(PAGE, corner, channels, [700, 400])]), CARD)
  })

  it('keeps the scale at 1 on a side with no length', () => {
    const flat = { left: 0, top: 0, width: 0, height: 10 }
    expect(morph(flat, CARD, [0, 0])[2]).toBe(1)
  })
})

describe('nested', () => {
  const TITLE: Box = { left: 244, top: 68, width: 180, height: 28 }
  const TITLE_ORIGIN: Origin = [0, 0]
  const OLD_TITLE: Box = { left: 36, top: 46, width: 100, height: 20 }

  it('composed with its parent\'s drawing, draws the element at its wanted box at every point of the move', () => {
    const start = morph(PAGE, CARD, CENTRE(PAGE))
    const titleStart = morph(TITLE, OLD_TITLE, TITLE_ORIGIN)
    for (const f of [0, 0.25, 0.5, 0.9, 1.1, 1]) {
      // The parent's channels and the title's wanted channels, part way from their starts to rest.
      const parent = start.map((value, i) => value + ((i < 2 ? 0 : 1) - value) * f) as Morph
      const wanted = drawn(TITLE, TITLE_ORIGIN, titleStart.map((value, i) => value + ((i < 2 ? 0 : 1) - value) * f) as Morph)
      const parentBox = drawn(PAGE, CENTRE(PAGE), parent)
      const own = nested(TITLE, wanted, TITLE_ORIGIN, PAGE, parentBox)
      // The title's own drawing first, then its parent's around it.
      const corners = [[TITLE.left, TITLE.top], [TITLE.left + TITLE.width, TITLE.top + TITLE.height]].map(
        (point) => apply(PAGE, CENTRE(PAGE), parent, apply(TITLE, TITLE_ORIGIN, own, point as [number, number])),
      )
      expectBox(boxOf(corners), wanted)
    }
  })

  it('with nothing of its own to add, keeps its own size with its origin carried by the parent', () => {
    const parent = morph(PAGE, CARD, CENTRE(PAGE))
    const parentBox = drawn(PAGE, CENTRE(PAGE), parent)
    const origin: Origin = [90, 14]
    const wanted = carried(TITLE, origin, PAGE, parentBox)
    expect([wanted.width, wanted.height]).toEqual([TITLE.width, TITLE.height])
    const own = nested(TITLE, wanted, origin, PAGE, parentBox)
    expect(own[0]).toBeCloseTo(0, 9)
    expect(own[1]).toBeCloseTo(0, 9)
    expect(own[2]).toBeCloseTo(1 / parent[2], 9)
    expect(own[3]).toBeCloseTo(1 / parent[3], 9)
    const centre = apply(PAGE, CENTRE(PAGE), parent, [TITLE.left + 90, TITLE.top + 14])
    expect(wanted.left + 90).toBeCloseTo(centre[0], 9)
    expect(wanted.top + 14).toBeCloseTo(centre[1], 9)
  })
})

describe('speeds', () => {
  it('turns a box\'s speed into channel speeds and back', () => {
    const speed: Box = { left: 120, top: -40, width: 300, height: 90 }
    for (const origin of [CENTRE(PAGE), [0, 0] as Origin]) {
      const channels = morphSpeed(PAGE, origin, speed)
      expectBox(boxSpeed(PAGE, origin, channels), speed)
    }
  })

  it('gives the centre\'s speed as it is and the size\'s speed over the new size, for a centre origin', () => {
    const speed: Box = { left: 100, top: 20, width: 60, height: 40 }
    const [x, y, sx, sy] = morphSpeed(PAGE, CENTRE(PAGE), speed)
    expect(x).toBeCloseTo(100 + 30, 9)
    expect(y).toBeCloseTo(20 + 20, 9)
    expect(sx).toBeCloseTo(60 / 480, 12)
    expect(sy).toBeCloseTo(40 / 360, 12)
  })

  it('matches the drawn box\'s rate of change', () => {
    const channels: Morph = [10, -5, 0.6, 0.8]
    const rate: Morph = [40, 10, 0.5, -0.2]
    const dt = 1e-6
    const before = drawn(PAGE, [30, 60], channels)
    const after = drawn(PAGE, [30, 60], channels.map((value, i) => value + rate[i]! * dt) as Morph)
    const speed = boxSpeed(PAGE, [30, 60], rate)
    for (const side of ['left', 'top', 'width', 'height'] as const) expect((after[side] - before[side]) / dt).toBeCloseTo(speed[side], 3)
  })
})
