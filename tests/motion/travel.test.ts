// travel's pure part: start corners in either writing direction and through a scroll, and the legs a fresh layout
// gives for an add, a removal, a reorder and a resize, mid-move, and with a stagger.
import { describe, expect, it } from 'vitest'
import { corner, relayout, type Leg, type Point } from '../../src/motion/travel.js'

const ROW = 48
const BASE = { left: 100, right: 400, top: 50 }

// A resting leg at a corner.
const still = (at: Point): Leg => ({ corner: at, at: [0, 0], heading: [0, 0] })
// Rows of the list stacked from the top, as corners.
const stack = (count: number): Point[] => Array.from({ length: count }, (_, i) => [0, i * ROW])

describe('corner', () => {
  it('is the top and left edge in the container\'s content, left to right', () => {
    expect(corner({ left: 120, right: 220, top: 150 }, BASE, [0, 0], false)).toEqual([20, 100])
  })

  it('is the top and right edge right to left, so a child that grows to the left does not travel', () => {
    const narrow = corner({ left: 300, right: 400, top: 50 }, BASE, [0, 0], true)
    const wide = corner({ left: 200, right: 400, top: 50 }, BASE, [0, 0], true)
    expect(narrow).toEqual(wide)
    expect(narrow).toEqual([0, 0])
  })

  it('adds the container\'s scroll, so scrolling it changes nothing', () => {
    const before = corner({ left: 120, right: 220, top: 150 }, BASE, [0, 0], false)
    const scrolled = corner({ left: 120, right: 220, top: 110 }, BASE, [0, 40], false)
    expect(scrolled).toEqual(before)
  })
})

describe('relayout', () => {
  it('on an add at the top, draws every kept row where it was and gives the new row no leg', () => {
    const legs = stack(3).map(still)
    const fresh = stack(4)
    const next = relayout([[undefined, fresh[0]!], ...legs.map((leg, i): [Leg, Point] => [leg, fresh[i + 1]!])], 0)
    expect(next[0]).toBeUndefined()
    for (const leg of next.slice(1)) {
      expect(leg!.at).toEqual([0, -ROW])
      expect(leg!.heading).toEqual([0, -ROW])
    }
  })

  it('on a removal, moves only the rows after it', () => {
    const legs = stack(3).map(still)
    const next = relayout([[legs[0], [0, 0]], [legs[2], [0, ROW]]], 0)
    expect(next[0]).toBe(legs[0])
    expect(next[1]!.at).toEqual([0, ROW])
  })

  it('on a reorder, sends each row from its old corner, and leaves one that kept its place alone', () => {
    const legs = stack(3).map(still)
    const next = relayout([[legs[2], [0, 0]], [legs[1], [0, ROW]], [legs[0], [0, 2 * ROW]]], 0)
    expect(next.map((leg) => leg!.at)).toEqual([[0, 2 * ROW], [0, 0], [0, -2 * ROW]])
    expect(next[1]).toBe(legs[1])
  })

  it('on a resize, moves the rows below and not the one that grew', () => {
    const legs = stack(3).map(still)
    const next = relayout([[legs[0], [0, 0]], [legs[1], [0, ROW + 40]], [legs[2], [0, 2 * ROW + 40]]], 0)
    expect(next[0]).toBe(legs[0])
    expect(next[1]!.at).toEqual([0, -40])
    expect(next[2]!.at).toEqual([0, -40])
  })

  it('mid-move, keeps drawing a row where it is and keeps it heading where it was heading', () => {
    const moving: Leg = { corner: [0, ROW], at: [0, -30], heading: [0, -10] }
    const [next] = relayout([[moving, [0, 2 * ROW]]], 0)
    expect(next!.corner).toEqual([0, 2 * ROW])
    // Drawn at its old corner plus its offset, as before the change.
    expect(next!.corner[1] + next!.at[1]).toBe(ROW - 30)
    expect(next!.corner[1] + next!.heading[1]).toBe(ROW - 10)
  })

  it('gives each moved row its index in document order times the stagger', () => {
    const legs = stack(4).map(still)
    const reversed = [...legs].reverse()
    const next = relayout(reversed.map((leg, i): [Leg, Point] => [leg, stack(4)[i]!]), 30)
    expect(next.map((leg) => leg!.wait)).toEqual([0, 30, 60, 90])
  })
})
