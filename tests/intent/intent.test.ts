// intent's triangle: whether a pointer moving from one point to another is heading for a box, with the box on each
// side and the near edge lengthened by the padding.
import { describe, expect, it } from 'vitest'
import { heading, INTENT_TRIANGLE_PAD } from '../../src/intent/intent.js'

// A submenu 100 by 200 with its top left corner at 300, 100, the specimen's place: to the right of the rows.
const box = { left: 300, right: 400, top: 100, bottom: 300 }

describe('heading', () => {
  it('is true for a diagonal towards the box, and false straight past it', () => {
    expect(heading([200, 320], [240, 290], box)).toBe(true)
    expect(heading([200, 320], [240, 360], box)).toBe(false)
  })

  it('is false when the pointer stood still or moved away', () => {
    expect(heading([200, 200], [200, 200], box)).toBe(false)
    expect(heading([200, 200], [180, 200], box)).toBe(false)
  })

  it('finds the near edge on each side', () => {
    // From the left, the right, above and below, each moving a third of the way to the box's centre.
    expect(heading([150, 200], [200, 200], box)).toBe(true)
    expect(heading([550, 200], [500, 200], box)).toBe(true)
    expect(heading([350, -50], [350, 0], box)).toBe(true)
    expect(heading([350, 450], [350, 400], box)).toBe(true)
    // And across the edge's ends, outside the triangle.
    expect(heading([550, 200], [500, 0], box)).toBe(false)
    expect(heading([350, 450], [550, 400], box)).toBe(false)
  })

  it('lengthens the near edge by the padding at each end', () => {
    // Heading for a point just above the top corner: inside with the padding, outside without.
    const from: [number, number] = [200, 120]
    const now: [number, number] = [250, 100]
    expect(INTENT_TRIANGLE_PAD).toBe(24)
    expect(heading(from, now, box)).toBe(true)
    expect(heading(from, now, box, 0)).toBe(false)
  })

  it('is false from inside the box', () => {
    expect(heading([350, 200], [360, 200], box)).toBe(false)
  })
})
