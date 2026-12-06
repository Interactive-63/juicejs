// zoom: where the pointer was, if the firing had one; the offset from a box's centre; and the peak about the
// viewport's centre or the pointer.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { offsetFrom, pointOf, zoom } from '../../../../src/feedback/juices/screen/zoom.js'
import { keyframesOf } from '../../../helpers/juice.js'

const VIEWPORT = { innerWidth: 800, innerHeight: 600 }
// A screen element taller than the viewport, scrolled 500 px down.
const SCREEN = { getBoundingClientRect: () => ({ left: 0, top: -500, width: 800, height: 2000 }) }

beforeEach(() => {
  Object.assign(globalThis, VIEWPORT)
})

afterEach(() => {
  for (const name of Object.keys(VIEWPORT)) delete (globalThis as Record<string, unknown>)[name]
})

it('reads the pointer from a pointer event and a mouse click, but not a key click, focus or no event', () => {
  expect(pointOf({ type: 'pointerdown', clientX: 10, clientY: 20 } as never)).toEqual([10, 20])
  expect(pointOf({ type: 'click', detail: 1, clientX: 10, clientY: 20 } as never)).toEqual([10, 20])
  expect(pointOf({ type: 'click', detail: 0, clientX: 0, clientY: 0 } as never)).toBeUndefined()
  expect(pointOf({ type: 'focusin' } as never)).toBeUndefined()
  expect(pointOf()).toBeUndefined()
})

it("measures a point's offset from the centre of a box", () => {
  expect(offsetFrom({ left: 100, top: 50, width: 200, height: 100 }, [150, 140])).toEqual([-50, 40])
})

it("scales about the viewport's centre", () => {
  const { frames } = keyframesOf(zoom, {}, { el: SCREEN })
  expect(frames[1]).toMatchObject({ transform: 'translate(0px,-200px) scale(1.04) translate(0px,200px)' })
  expect(frames[2]).toEqual({})
})

it('scales about the pointer when asked and there is one, and about the centre after a key click', () => {
  const pointer = { type: 'pointerdown', clientX: 100, clientY: 100 } as never
  const keyed = { type: 'click', detail: 0, clientX: 0, clientY: 0 } as never
  expect(keyframesOf(zoom, { at: 'pointer' }, { el: SCREEN, event: pointer }).frames[1]).toMatchObject({
    transform: 'translate(-300px,-400px) scale(1.04) translate(300px,400px)',
  })
  expect(keyframesOf(zoom, { at: 'pointer' }, { el: SCREEN, event: keyed }).frames[1]).toMatchObject({
    transform: 'translate(0px,-200px) scale(1.04) translate(0px,200px)',
  })
})
