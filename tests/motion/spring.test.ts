// The stepped spring on the manual clock: retargeting, rest, frame-rate independence, live roles,
// settled, listeners, reduced motion and time scale.
import { beforeEach, describe, expect, it } from 'vitest'
import { solveSpring } from '../../src/motion/solve.js'
import { fresh } from '../helpers/fresh.js'

const FRAME_60 = 1000 / 60
const FRAME_120 = 1000 / 120
const STEP_AGREEMENT_TOLERANCE = 1e-9
const SLOW = { response: 1000, bounce: 0.3 }
// More frames than any spring here needs to come to rest.
const ENOUGH_FRAMES = 600

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
})

// Steps the manual clock `count` frames of `ms` each.
function step(count: number, ms = FRAME_60): void {
  for (let i = 0; i < count; i++) lib.clock.step(ms)
}

// Whether a promise has settled, checked after pending callbacks have run.
async function isSettled(promise: Promise<unknown>): Promise<boolean> {
  let settled = false
  void promise.then(() => (settled = true))
  await Promise.resolve()
  await Promise.resolve()
  return settled
}

describe('retargeting', () => {
  it('keeps the velocity it has when no velocity is given', () => {
    const s = lib.spring(SLOW).to(100)
    step(10)
    const { value, velocity } = s
    expect(velocity).toBeGreaterThan(0)
    s.to(-50)
    expect(s.value).toBe(value)
    expect(s.velocity).toBe(velocity)
    expect(s.target).toBe(-50)
    step(1)
    const expected = solveSpring(SLOW, value + 50, velocity, FRAME_60 / 1000)
    expect(s.value).toBeCloseTo(-50 + expected.x, 9)
  })

  it('replaces the velocity when one is given', () => {
    const s = lib.spring(SLOW).to(100)
    step(10)
    s.to(100, { velocity: -3000 })
    expect(s.velocity).toBe(-3000)
  })

  it('uses a spring given to to() for that move only', () => {
    const s = lib.spring(SLOW).to(100, { spring: '200 0' })
    step(1)
    expect(s.value).toBeCloseTo(100 + solveSpring({ response: 200, bounce: 0 }, -100, 0, FRAME_60 / 1000).x, 9)
  })
})

describe('rest', () => {
  it('lands exactly on the target with velocity 0, and leaves the clock', () => {
    const s = lib.spring('snap').to(240)
    expect(lib.clock.running).toBe(true)
    step(ENOUGH_FRAMES)
    expect(s.value).toBe(240)
    expect(s.velocity).toBe(0)
    expect(lib.clock.running).toBe(false)
  })

  it('lands once inside its precision, which a third argument sets', () => {
    const coarse = lib.spring('snap', 0).to(1)
    const fine = lib.spring('snap', 0, lib.SPRING_PRECISION_SCALE).to(1)
    let coarseFrames = 0
    let fineFrames = 0
    for (let i = 0; i < ENOUGH_FRAMES; i++) {
      lib.clock.step(FRAME_60)
      if (coarse.velocity) coarseFrames++
      if (fine.velocity) fineFrames++
    }
    expect(fineFrames).toBeGreaterThan(coarseFrames)
    expect(fine.value).toBe(1)
  })
})

it('gives the same values at the same times at 60 and 120 frames a second', () => {
  const FRAMES_AT_60 = 90
  // The state of a spring stepped at one frame gap, read every `every` frames.
  const run = (gap: number, every: number) => {
    const s = lib.spring(SLOW).to(100, { velocity: 400 })
    const states: number[][] = []
    for (let i = 1; i <= FRAMES_AT_60 * every; i++) {
      lib.clock.step(gap)
      if (i % every == 0) states.push([s.value, s.velocity])
    }
    s.stop()
    return states
  }
  const at60 = run(FRAME_60, 1)
  const at120 = run(FRAME_120, 2)
  at60.forEach(([value, velocity], i) => {
    expect(Math.abs(value! - at120[i]![0]!)).toBeLessThan(STEP_AGREEMENT_TOLERANCE)
    expect(Math.abs(velocity! - at120[i]![1]!)).toBeLessThan(STEP_AGREEMENT_TOLERANCE)
  })
})

it('reads a feel role when a move starts, so a patch changes the next move and not the one under way', () => {
  lib.feel({ travel: SLOW })
  const s = lib.spring('travel').to(100)
  step(5)
  lib.feel({ travel: { response: 150, bounce: 0 } })
  step(5)
  expect(s.value).toBeCloseTo(100 + solveSpring(SLOW, -100, 0, (10 * FRAME_60) / 1000).x, 9)

  const { value, velocity } = s
  s.to(0)
  step(1)
  expect(s.value).toBeCloseTo(solveSpring({ response: 150, bounce: 0 }, value, velocity, FRAME_60 / 1000).x, 9)
})

describe('settled', () => {
  it('resolves at rest', async () => {
    const s = lib.spring('snap').to(10)
    const settled = s.settled
    step(5)
    expect(await isSettled(settled)).toBe(false)
    step(ENOUGH_FRAMES)
    expect(await isSettled(settled)).toBe(true)
  })

  it('resolves at set() and at stop()', async () => {
    const s = lib.spring('snap').to(10)
    const first = s.settled
    s.set(4)
    expect(await isSettled(first)).toBe(true)
    expect(s.value).toBe(4)
    expect(s.target).toBe(4)
    expect(lib.clock.running).toBe(false)

    s.to(20)
    const second = s.settled
    step(3)
    s.stop()
    expect(await isSettled(second)).toBe(true)
    expect(lib.clock.running).toBe(false)
  })

  it('is already resolved for a spring at rest', async () => {
    expect(await isSettled(lib.spring().settled)).toBe(true)
  })
})

it('tells its listeners of every change, including set() and the landing, until removed', () => {
  const s = lib.spring('snap')
  const seen: number[][] = []
  const remove = s.on((value, velocity) => seen.push([value, velocity]))
  s.set(5)
  expect(seen).toEqual([[5, 0]])
  s.to(10)
  step(ENOUGH_FRAMES)
  expect(seen.at(-1)).toEqual([10, 0])
  expect(seen.length).toBeGreaterThan(3)
  remove()
  s.set(0)
  expect(seen.at(-1)).toEqual([10, 0])
})

it('jumps to its target under reduced motion, without joining the clock', async () => {
  lib.config({ reducedMotion: 'on' })
  const s = lib.spring('snap')
  const seen: number[] = []
  s.on((value) => seen.push(value))
  s.to(80)
  expect(s.value).toBe(80)
  expect(s.velocity).toBe(0)
  expect(lib.clock.running).toBe(false)
  expect(seen).toEqual([80])
  expect(await isSettled(s.settled)).toBe(true)
})

it('holds its value under time.scale(0) without coming to rest, and carries on after', () => {
  const s = lib.spring(SLOW).to(100)
  step(5)
  const { value, velocity } = s
  lib.time.scale(0)
  step(30)
  expect(s.value).toBe(value)
  expect(s.velocity).toBe(velocity)
  expect(lib.clock.running).toBe(true)
  lib.time.scale(1)
  step(1)
  expect(s.value).toBeCloseTo(100 + solveSpring(SLOW, value - 100, velocity, FRAME_60 / 1000).x, 9)
})
