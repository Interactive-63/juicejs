// The flash limiter: a sliding one-second window shared by every flash, switched off by a limit of 0.
import { beforeEach, expect, it } from 'vitest'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
})

it('drops the fourth flash in a second, and lets one through once the first leaves the window', () => {
  expect([lib.flash(0), lib.flash(100), lib.flash(200), lib.flash(900)]).toEqual([true, true, true, false])
  expect(lib.flash(999)).toBe(false)
  expect(lib.flash(1000)).toBe(true)
  expect(lib.flash(1050)).toBe(false)
})

it('follows the configured limit, and lets every flash through at 0', () => {
  lib.config({ flashLimit: 1 })
  expect([lib.flash(0), lib.flash(10)]).toEqual([true, false])
  lib.config({ flashLimit: 0 })
  expect(Array.from({ length: 20 }, (_, i) => lib.flash(20 + i))).toEqual(Array(20).fill(true))
})

it('counts a flash booked ahead against any flash within a second either side of it', () => {
  expect([lib.flash(0, 800), lib.flash(0), lib.flash(0), lib.flash(100), lib.flash(900)]).toEqual([true, true, true, false, false])
  expect(lib.flash(1000)).toBe(true)
  expect([lib.flash(1000, 900), lib.flash(1000, 950), lib.flash(1000, 960)]).toEqual([true, true, false])
})
