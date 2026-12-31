// timeScale, on the manual clock: the rate for a span of real time, the clock slowed with it, overlapping
// slow-downs ending in either order, freezes inside and around one, the page's own scale surviving, and
// stopping one.
import { beforeEach, expect, it } from 'vitest'
import type { Handle } from '../../../../src/core/registry.js'
import { flush } from '../../../helpers/fake-animation.js'
import { fresh } from '../../../helpers/fresh.js'

const FRAME_MS = 50

let lib: Awaited<ReturnType<typeof fresh>>
let timeScale: typeof import('../../../../src/feedback/juices/time/timeScale.js').timeScale

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  // Loaded after the fresh modules, so it drives the same time controller and clock as the test.
  timeScale = (await import('../../../../src/feedback/juices/time/timeScale.js')).timeScale
})

// Plays a slow-down with no delay, so it starts at once.
function slow(rate: number, duration: number): Handle {
  return timeScale.play({ index: 0, delay: 0 } as never, { rate, duration } as never) as Handle
}

// Steps the clock through `ms` of real time.
function run(ms: number): void {
  for (let left = ms; left > 0; left -= FRAME_MS) lib.clock.step(Math.min(FRAME_MS, left))
}

it('slows time for its duration of real time, the clock too, then puts the rate back and finishes', async () => {
  const steps: number[] = []
  lib.clock.add((dt) => steps.push(dt))
  const handle = slow(0.3, 400)
  let finished = false
  void handle.finished.then(() => (finished = true))
  run(350)
  expect(lib.time.rate).toBe(0.3)
  expect(steps.at(-1)).toBeCloseTo(FRAME_MS * 0.3)
  run(50)
  await flush()
  expect([lib.time.rate, finished]).toEqual([1, true])
})

it('lets the newest of two overlapping slow-downs set the rate, whichever ends first', () => {
  slow(0.3, 400)
  run(100)
  slow(0.5, 400)
  run(300)
  expect(lib.time.rate).toBe(0.5)
  run(100)
  expect(lib.time.rate).toBe(1)

  slow(0.3, 400)
  run(100)
  slow(0.5, 100)
  run(100)
  expect(lib.time.rate).toBe(0.3)
  run(200)
  expect(lib.time.rate).toBe(1)
})

it('returns from a freeze inside a slow-down to the slow rate', () => {
  slow(0.3, 400)
  run(100)
  lib.time.freeze(60)
  expect(lib.time.rate).toBe(0)
  run(100)
  expect(lib.time.rate).toBe(0.3)
  run(200)
  expect(lib.time.rate).toBe(1)
})

it('starts and ends a slow-down inside a freeze without stopping the page for good', () => {
  lib.time.freeze(200)
  run(50)
  slow(0.3, 100)
  run(100)
  expect(lib.time.rate).toBe(0)
  run(50)
  expect(lib.time.rate).toBe(1)

  lib.time.freeze(100)
  run(50)
  slow(0.3, 400)
  run(50)
  expect(lib.time.rate).toBe(0.3)
  run(350)
  expect(lib.time.rate).toBe(1)
})

it("leaves the page's own time.scale() made during a slow-down in place", () => {
  slow(0.3, 400)
  run(100)
  lib.time.scale(0.8)
  run(300)
  expect(lib.time.rate).toBe(0.8)
})

it('ends at once when stopped', async () => {
  const handle = slow(0.3, 400)
  run(100)
  handle.cancel()
  expect(lib.time.rate).toBe(1)
  await expect(handle.finished).resolves.toBeUndefined()
})

it('holds time still for a rate below 0 or not a number, and puts the rate back after it', () => {
  for (const rate of [-1, NaN, 'slow' as unknown as number]) {
    slow(rate, 100)
    expect(lib.time.rate).toBe(0)
    run(100)
    expect(lib.time.rate).toBe(1)
  }
})
