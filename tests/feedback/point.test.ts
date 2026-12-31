// Where a firing happened: the pointer from a pointer event or a mouse click, never from a key's click, and
// the centre of the target otherwise.
import { expect, it } from 'vitest'
import { emitPoint, pointOf } from '../../src/feedback/point.js'

// A target whose box is 100 by 40 at (20, 60).
const el = { isConnected: true, getBoundingClientRect: () => ({ x: 20, y: 60, width: 100, height: 40 }) }

it('reads the pointer from a pointer event and a mouse click, but not a key click, focus or no event', () => {
  expect(pointOf({ type: 'pointerdown', clientX: 10, clientY: 20 } as never)).toEqual([10, 20])
  expect(pointOf({ type: 'click', detail: 1, clientX: 10, clientY: 20 } as never)).toEqual([10, 20])
  expect(pointOf({ type: 'click', detail: 0, clientX: 0, clientY: 0 } as never)).toBeUndefined()
  expect(pointOf({ type: 'focusin' } as never)).toBeUndefined()
  expect(pointOf()).toBeUndefined()
})

it('starts at the pointer when asked and the firing has one', () => {
  const event = { type: 'pointerup', clientX: 300, clientY: 200 }
  expect(emitPoint({ el, event } as never, 'pointer')).toEqual([300, 200])
})

it("starts at the target's centre after a key's click, with no event, or when asked for the centre", () => {
  const keyed = { type: 'click', detail: 0, clientX: 0, clientY: 0 }
  const pointer = { type: 'pointerup', clientX: 300, clientY: 200 }
  expect(emitPoint({ el, event: keyed } as never, 'pointer')).toEqual([70, 80])
  expect(emitPoint({ el } as never, 'pointer')).toEqual([70, 80])
  expect(emitPoint({ el, event: pointer } as never, 'center')).toEqual([70, 80])
})

it('has no centre to start from on a target that has left the page, and still starts at the pointer', () => {
  const gone = { ...el, isConnected: false }
  expect(emitPoint({ el: gone } as never, 'center')).toBeUndefined()
  expect(emitPoint({ el: gone, event: { type: 'pointerup', clientX: 3, clientY: 2 } } as never, 'pointer')).toEqual([3, 2])
})
