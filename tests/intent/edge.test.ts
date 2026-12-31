// edge's geometry: where a segment from outside a box first crosses into it, and the edge nearest that point.
import { describe, expect, it } from 'vitest'
import { crossing, edge, nearestEdge } from '../../src/intent/edge.js'

// A 200 by 100 box with its top left corner at 100, 100.
const box = { left: 100, top: 100, right: 300, bottom: 200, width: 200, height: 100 } as DOMRectReadOnly

describe('crossing', () => {
  it('finds where a fast entry from the left crossed, though it landed near the top', () => {
    const [x, y] = crossing(box, 20, 160, 140, 104)
    expect(x).toBeCloseTo(0, 9)
    expect(y).toBeCloseTo(0.227, 3)
    expect(nearestEdge(box, x, y)).toBe('left')
  })

  it('finds the exit through the bottom when given the outside point first', () => {
    const [x, y] = crossing(box, 200, 260, 200, 150)
    expect(x).toBe(0.5)
    expect(y).toBeCloseTo(1, 9)
    expect(nearestEdge(box, x, y)).toBe('bottom')
  })

  it('uses the second point when the first is not outside, or is nowhere', () => {
    expect(crossing(box, 150, 150, 290, 110)).toEqual([0.95, 0.1])
    expect(crossing(box, Infinity, Infinity, 290, 110)).toEqual([0.95, 0.1])
  })

  it('holds a point outside the box to its edge', () => {
    expect(crossing(box, 150, 150, 400, 50)).toEqual([1, 0])
  })
})

describe('nearestEdge', () => {
  it('measures on the page, so a wide box is judged by pixels and not by share', () => {
    expect(nearestEdge(box, 0.1, 0.3)).toBe('left')
    expect(nearestEdge(box, 0.2, 0.3)).toBe('top')
  })
})

describe('edge', () => {
  it('names the side left by when the pointer has gone straight out of the window', () => {
    const states: Record<string, unknown> = {}
    const el = Object.assign(new EventTarget(), { matches: () => false, closest: () => null })
    const api = {
      rect: () => box,
      pointer: { x: Infinity, y: Infinity, subscribe: () => () => {} },
      setVar() {},
      setState: (_el: unknown, name: string, value: unknown) => void (states[name] = value),
    }
    edge.attach(el as never, {}, api as never)
    el.dispatchEvent(Object.assign(new Event('pointerleave'), { pointerType: 'mouse', clientX: 90, clientY: 150 }))
    expect(states.out).toBe('left')
  })
})
