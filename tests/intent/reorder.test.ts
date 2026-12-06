// reorder's pure part: the place a lifted row's centre reaches past the others' cached midpoints, going up, going
// down, with rows of different sizes and right to left, and the room the rows it passes make.
import { describe, expect, it } from 'vitest'
import { place, room, shift, slot, spans, type Span } from '../../src/intent/reorder.js'

// Five 44 px rows, 8 px apart, from the top: the specimen's list.
const ROWS: Span[] = [0, 1, 2, 3, 4].map((i) => [i * 52, i * 52 + 44])
// Its centre when moved by an offset from its own place.
const centre = (rows: Span[], i: number, offset: number) => (rows[i]![0] + rows[i]![1]) / 2 + offset

describe('place', () => {
  it('stays put until the centre passes a neighbour\'s midpoint', () => {
    expect(place(ROWS, 2, centre(ROWS, 2, 0))).toBe(2)
    expect(place(ROWS, 2, centre(ROWS, 2, 51))).toBe(2)
    expect(place(ROWS, 2, centre(ROWS, 2, -51))).toBe(2)
  })

  it('moves down a place for each midpoint passed going down', () => {
    expect(place(ROWS, 1, centre(ROWS, 1, 53))).toBe(2)
    expect(place(ROWS, 1, centre(ROWS, 1, 105))).toBe(3)
    expect(place(ROWS, 1, centre(ROWS, 1, 1000))).toBe(4)
  })

  it('moves up a place for each midpoint passed going up', () => {
    expect(place(ROWS, 3, centre(ROWS, 3, -53))).toBe(2)
    expect(place(ROWS, 3, centre(ROWS, 3, -157))).toBe(0)
    expect(place(ROWS, 3, centre(ROWS, 3, -1000))).toBe(0)
  })

  it('reads rows of different sizes by their own midpoints', () => {
    // A 20 px row, a 100 px row and a 40 px row, 10 px apart.
    const rows: Span[] = [
      [0, 20],
      [30, 130],
      [140, 180],
    ]
    // The small row's centre (10) must pass the tall row's midpoint (80) to go below it.
    expect(place(rows, 0, centre(rows, 0, 69))).toBe(0)
    expect(place(rows, 0, centre(rows, 0, 71))).toBe(1)
    // The tall row's centre (80) passes the small row's midpoint (10) going up only after 70 px.
    expect(place(rows, 1, centre(rows, 1, -69))).toBe(1)
    expect(place(rows, 1, centre(rows, 1, -71))).toBe(0)
  })

  it('follows the flow right to left, where a row further left comes later', () => {
    // Three 100 px rows from the right edge at 400, 10 px apart.
    const boxes = [300, 190, 80].map((left) => ({ left, right: left + 100, top: 0, bottom: 40 }))
    const rows = spans(boxes, 'x', true)
    expect(rows[0]![0]).toBeLessThan(rows[1]![0])
    // Moving the first row 120 px to the left is 120 px along the flow.
    expect(place(rows, 0, centre(rows, 0, 120))).toBe(1)
    expect(place(rows, 0, centre(rows, 0, -120))).toBe(0)
  })
})

describe('room', () => {
  it('is the lifted row\'s size and the spacing to its next neighbour', () => {
    expect(room(ROWS, 0)).toBe(52)
    expect(room(ROWS, 2)).toBe(52)
  })

  it('takes the spacing to the row before for the last row, and none for a list of one', () => {
    const rows: Span[] = [
      [0, 30],
      [42, 102],
    ]
    expect(room(rows, 1)).toBe(72)
    expect(room([[0, 30]], 0)).toBe(30)
  })

  it('moves only the rows between the lifted row\'s place and where it was, towards its old place', () => {
    expect([0, 1, 2, 3, 4].map((i) => shift(i, 1, 3, 52))).toEqual([0, 0, -52, -52, 0])
    expect([0, 1, 2, 3, 4].map((i) => shift(i, 3, 0, 52))).toEqual([52, 52, 52, 0, 0])
    expect([0, 1, 2].map((i) => shift(i, 1, 1, 52))).toEqual([0, 0, 0])
  })

  it('puts the lifted row where the rows that made room leave space for it', () => {
    const rows: Span[] = [
      [0, 20],
      [30, 130],
      [140, 180],
    ]
    // Down past the tall row: its end meets the tall row's old end, which the tall row has moved up by 30.
    expect(slot(rows, 0, 1)).toBe(110)
    // Up past both: its start takes the first row's.
    expect(slot(rows, 2, 0)).toBe(-140)
    expect(slot(rows, 1, 1)).toBe(0)
  })
})
