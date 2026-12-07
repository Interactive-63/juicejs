// vibrate: the pattern handed to the device from a number, a string and an array, and nothing without the API
// or with haptics off.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let vibrate: typeof import('../../../../src/feedback/juices/haptics/vibrate.js').vibrate
let calls: unknown[]

beforeEach(async () => {
  lib = await fresh()
  // Loaded after the fresh modules, so it reads the same configuration as the test.
  ;({ vibrate } = await import('../../../../src/feedback/juices/haptics/vibrate.js'))
  calls = []
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (pattern: unknown) => calls.push(pattern) }, configurable: true, writable: true })
})

afterEach(() => {
  delete (globalThis as Record<string, unknown>).navigator
})

// Plays vibrate with a pattern and returns what it gave back.
function fire(pattern?: number | string): unknown {
  return vibrate.play({} as never, { ...vibrate.defaults, ...(pattern == null ? {} : { pattern }) } as never)
}

it('vibrates for the default 10 ms, a number given, or a pattern written as a string, and returns nothing', () => {
  expect(fire()).toBeUndefined()
  fire(25)
  fire('10,40,10')
  expect(calls).toEqual([10, 25, [10, 40, 10]])
})

it('hands an array pattern from script to the device unchanged, not rolled as a pair', () => {
  const p = lib.params(vibrate, { pattern: [10, 40, 10] }, { intensity: 1 }, Math.random, false)
  vibrate.play({} as never, p as never)
  expect(calls).toEqual([[10, 40, 10]])
})

it('does nothing with haptics off', () => {
  lib.config({ haptics: false })
  fire()
  expect(calls).toEqual([])
})

it('does nothing, and does not throw, where the device has no vibration', () => {
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true })
  expect(() => fire()).not.toThrow()
})
