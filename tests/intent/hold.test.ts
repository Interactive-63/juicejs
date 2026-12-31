// hold's duration as written on the element: milliseconds or seconds, and the default for anything not above 0.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { hold, HOLD_DURATION } from '../../src/intent/hold.js'

beforeEach(() => {
  Object.assign(globalThis, { addEventListener() {}, removeEventListener() {}, document: new EventTarget() })
})
afterEach(() => {
  for (const name of ['addEventListener', 'removeEventListener', 'document']) delete (globalThis as Record<string, unknown>)[name]
})

// How long, to 10 ms, a key must be held on an element with the given juice-hold-duration.
function lasts(written: string): number {
  const el = Object.assign(new EventTarget(), {
    getAttribute: (name: string) => (name == 'juice-hold-duration' ? written : null),
    matches: () => false,
    closest: () => null,
  })
  let frame!: (dt: number) => void
  let done = false
  const api = {
    spring: () => ({ on: () => () => {}, set() {}, to() {}, stop() {} }),
    setVar() {},
    setState() {},
    emit: () => (done = true),
    clock: { add: (fn: (dt: number) => void) => ((frame = fn), () => {}) },
  }
  const detach = hold.attach(el as never, { spring: 'press' }, api as never)
  el.dispatchEvent(Object.assign(new Event('keydown'), { key: ' ' }))
  let ms = 0
  while (!done) frame(10), (ms += 10)
  detach()
  return ms
}

it('reads the written duration in milliseconds or seconds', () => {
  expect([lasts('900'), lasts('900ms'), lasts('1s'), lasts('1.5s')]).toEqual([900, 900, 1000, 1500])
})

it('uses the default for a duration that is not above 0', () => {
  expect([lasts(''), lasts('0'), lasts('-200'), lasts('soon')]).toEqual(Array(4).fill(HOLD_DURATION))
})
