// A drag's decisions: its travel along an axis, snap points from text, the point a release chooses with its
// finish line, the point a key goes to, and the slop deciding between a drag, a click and a scroll.
import { describe, expect, it } from 'vitest'
import { choose, decide, DRAG_SLOP, label, nearest, points, towards, travel } from '../../src/intent/snap.js'

describe('travel', () => {
  it('runs from lining up with the start of the bounds to lining up with the end', () => {
    // A 40 px knob resting at 106 in a 300 px track starting at 100.
    expect(travel(106, 40, 100, 300)).toEqual([-6, 254])
  })

  it('runs backwards for an element larger than its bounds, such as a strip of cards', () => {
    expect(travel(0, 900, 0, 300)).toEqual([0, -600])
  })

  it('swaps its ends when the axis runs right to left', () => {
    expect(travel(106, 40, 100, 300, true)).toEqual([254, -6])
  })
})

describe('points', () => {
  it('reads start, end, percentages of the travel and pixels from the start', () => {
    expect(points('start, end, 50%, 20px, 30', 0, 200)).toEqual([
      { at: 'start', offset: 0 },
      { at: 'end', offset: 200 },
      { at: '50%', offset: 100 },
      { at: '20', offset: 20 },
      { at: '30', offset: 30 },
    ])
  })

  it('measures pixels towards the end when the travel runs backwards', () => {
    expect(points('start, 50, end', 200, 0).map((point) => point.offset)).toEqual([200, 150, 0])
  })

  it('skips what it cannot read, and labels match juice-at however they were written', () => {
    expect(points('start, , nowhere, END', 0, 100).map((point) => point.at)).toEqual(['start', 'end'])
    expect(label(' 120px ')).toBe('120')
  })
})

describe('choose', () => {
  const ends = [0, 100]

  it('with no point it was at, goes to the point nearest the landing', () => {
    expect(choose(ends, -1, 40, 0.6)).toBe(0)
    expect(choose(ends, -1, 60, 0.6)).toBe(1)
  })

  it('at a finish of 0.5, is plain nearest from either end', () => {
    expect(choose(ends, 0, 49, 0.5)).toBe(0)
    expect(choose(ends, 0, 51, 0.5)).toBe(1)
    expect(choose(ends, 1, 51, 0.5)).toBe(1)
    expect(choose(ends, 1, 49, 0.5)).toBe(0)
  })

  it('at 0.6, leaves the point it was at only once the landing passes 60% of the way to the next', () => {
    expect(choose(ends, 0, 55, 0.6)).toBe(0)
    expect(choose(ends, 0, 65, 0.6)).toBe(1)
    expect(choose(ends, 1, 45, 0.6)).toBe(1)
    expect(choose(ends, 1, 35, 0.6)).toBe(0)
  })

  it('once past the finish, takes the point nearest the landing on that side, however far', () => {
    expect(choose([0, 50, 100, 150], 0, 140, 0.6)).toBe(3)
    expect(choose([0, 50, 100], 0, 22, 0.4)).toBe(1)
  })

  it('stays where it was when the landing is beyond the last point on that side', () => {
    expect(choose(ends, 1, 400, 0.5)).toBe(1)
    expect(choose(ends, 0, -50, 0.5)).toBe(0)
  })

  it('works on points in any order, and on a travel that runs backwards', () => {
    expect(choose([100, 0, 50], 1, 80, 0.5)).toBe(0)
    expect(choose([0, -600], 0, -400, 0.6)).toBe(1)
  })
})

describe('nearest and towards', () => {
  it('finds the nearest offset, or -1 among none', () => {
    expect(nearest([0, 50, 100], 70)).toBe(1)
    expect(nearest([], 70)).toBe(-1)
  })

  it('steps to the next point towards the end or the start, in progress along the travel', () => {
    const offsets = [0, 100, 50]
    expect(towards(offsets, 0, 100, 0, 1)).toBe(2)
    expect(towards(offsets, 0, 100, 0.5, 1)).toBe(1)
    expect(towards(offsets, 0, 100, 1, 1)).toBe(-1)
    expect(towards(offsets, 0, 100, 0.5, -1)).toBe(0)
  })

  it('jumps to the first and last from beyond either end', () => {
    expect(towards([50, 0, 100], 0, 100, -Infinity, 1)).toBe(1)
    expect(towards([50, 0, 100], 0, 100, Infinity, -1)).toBe(2)
  })

  it('reads progress on a travel that runs backwards', () => {
    expect(towards([0, -300, -600], 0, -600, 0, 1)).toBe(1)
  })
})

describe('decide', () => {
  it('is a click until the slop is passed', () => {
    expect(decide(DRAG_SLOP, 0, 'x')).toBe(0)
    expect(decide(3, 3, 'x')).toBe(0)
  })

  it('becomes a drag past the slop along the axis', () => {
    expect(decide(DRAG_SLOP + 1, 0, 'x')).toBe(1)
    expect(decide(0, -(DRAG_SLOP + 1), 'y')).toBe(1)
  })

  it('hands the gesture back past the slop across the axis first', () => {
    expect(decide(1, DRAG_SLOP + 1, 'x')).toBe(-1)
    expect(decide(DRAG_SLOP + 1, 2, 'y')).toBe(-1)
  })

  it('lets the larger movement decide when both pass the slop at once', () => {
    expect(decide(8, 6, 'x')).toBe(1)
    expect(decide(6, 8, 'x')).toBe(-1)
  })

  it('on both axes, any direction past the slop is a drag', () => {
    expect(decide(2, 3, 'both')).toBe(0)
    expect(decide(4, 4, 'both')).toBe(1)
    expect(decide(0, -9, 'both')).toBe(1)
  })
})
