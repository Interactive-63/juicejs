// freeze, on the manual clock: the page held still, its handle finishing after its own duration of real
// time even inside a longer freeze, and once a firing.
import { beforeEach, expect, it } from 'vitest'
import type { Handle } from '../../../../src/core/registry.js'
import { flush } from '../../../helpers/fake-animation.js'
import { fresh } from '../../../helpers/fresh.js'

const FRAME_MS = 20

let lib: Awaited<ReturnType<typeof fresh>>
let freeze: typeof import('../../../../src/feedback/juices/time/freeze.js').freeze

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  // Loaded after the fresh modules, so it drives the same time controller and clock as the test.
  freeze = (await import('../../../../src/feedback/juices/time/freeze.js')).freeze
})

// Plays a freeze with no delay on the target at the given index.
function play(duration: number, index = 0): Handle | undefined {
  return freeze.play({ index, delay: 0 } as never, { duration } as never) as Handle | undefined
}

// Steps the clock through `ms` of real time.
function run(ms: number): void {
  for (let left = ms; left > 0; left -= FRAME_MS) lib.clock.step(Math.min(FRAME_MS, left))
}

it('holds time still and finishes after its own duration, even while a longer freeze keeps it still', async () => {
  const handle = play(60)!
  let finished = false
  void handle.finished.then(() => (finished = true))
  lib.time.freeze(200)
  expect(lib.time.rate).toBe(0)
  run(60)
  await flush()
  expect([finished, lib.time.rate]).toEqual([true, 0])
  run(140)
  expect(lib.time.rate).toBe(1)
})

it('freezes once a firing, doing nothing for a second target', () => {
  expect(play(60, 1)).toBeUndefined()
  expect(lib.time.rate).toBe(1)
})
