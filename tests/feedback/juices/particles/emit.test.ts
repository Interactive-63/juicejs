// The particle emitter on the manual clock: one step of a particle, the same flight at 60 and 120 frames a
// second, the count following intensity and reduced motion, each particle's own speed, life and size, the cap dropping the oldest first, a handle that
// ends with its last particle, stopping one emission only, and the colours to throw.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { FiredDef, Handle } from '../../../../src/core/registry.js'
import type { Particle } from '../../../../src/feedback/juices/particles/emit.js'
import { fresh } from '../../../helpers/fresh.js'

// How close, in px, the same flight lands at 60 and at 120 frames a second: about 1% of the 140 px it travels.
const FRAME_RATE_TOLERANCE_PX = 2
const FRAME_MS = 20

let lib: Awaited<ReturnType<typeof fresh>>
let emitter: typeof import('../../../../src/feedback/juices/particles/emit.js')
let burst: FiredDef<any>
let canvas: { isConnected: boolean; removed: number }

// A target 100 px square at the top left of the viewport.
const el = { isConnected: true, getBoundingClientRect: () => ({ x: 0, y: 0, width: 100, height: 100 }) }

beforeEach(async () => {
  lib = await fresh()
  lib.config({ clock: 'manual' })
  // Loaded after the fresh modules, so it runs on the same clock and configuration as the test.
  emitter = await import('../../../../src/feedback/juices/particles/emit.js')
  ;({ burst } = await import('../../../../src/feedback/juices/particles/burst.js'))
  // The few page pieces the emitter touches. The canvas draws nothing here; the browser suite covers it.
  canvas = { isConnected: false, removed: 0 }
  const node = {
    style: {},
    get isConnected() {
      return canvas.isConnected
    },
    setAttribute() {},
    getContext: () => null,
    remove: () => ((canvas.isConnected = false), canvas.removed++),
  }
  Object.assign(globalThis, {
    devicePixelRatio: 1,
    document: {
      createElement: () => node,
      body: { append: () => (canvas.isConnected = true) },
      documentElement: { clientWidth: 800, clientHeight: 600 },
    },
    getComputedStyle: () => ({ backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(10, 20, 30)' }),
  })
})

afterEach(() => {
  for (const name of ['devicePixelRatio', 'document', 'getComputedStyle']) delete (globalThis as Record<string, unknown>)[name]
})

// Emits a burst on the target with the given spec, its parameters resolved as the runtime does.
function fire(spec: object = {}, { intensity = 1, reduced = false, seed = 1 } = {}): Handle | undefined {
  const rand = mulberry32(seed)
  const p = lib.params(burst, spec, { intensity }, rand, reduced)
  return burst.play({ index: 0, delay: 0, rand, el } as never, p as never) as Handle | undefined
}

// Steps the clock through `ms`.
function run(ms: number): void {
  for (let left = ms; left > 0; left -= FRAME_MS) lib.clock.step(Math.min(FRAME_MS, left))
}

// A particle thrown sideways with gravity and drag, a second to live.
function particle(patch: Partial<Particle> = {}): Particle {
  return {
    x: 0, y: 0, vx: 100, vy: 0, rotation: 0, spin: 90, flip: 0, flipRate: 0, size: 10, color: '#000',
    age: 0, life: 1000, gravity: 1000, drag: 2, shape: 'square', fade: 1, ...patch,
  }
}

it('steps one particle: gravity adds, drag takes a share away, it moves and turns, and it fades in its last 30%', () => {
  const next = emitter.step(particle(), 100)
  const keep = Math.exp(-0.2)
  expect(next.vx).toBeCloseTo(100 * keep)
  expect(next.vy).toBeCloseTo(100 * keep)
  expect(next.x).toBeCloseTo(10 * keep)
  expect(next.y).toBeCloseTo(10 * keep)
  expect([next.rotation, next.age, next.fade]).toEqual([9, 100, 1])
  expect(emitter.step(particle({ age: 800 }), 50).fade).toBeCloseTo(0.25)
  expect(emitter.step(particle({ age: 950 }), 50).fade).toBe(0)
})

it('lands the same flight within 2 px at 60 and at 120 frames a second', () => {
  // Flies a particle for half a second at the given frame rate.
  const fly = (fps: number) => {
    let q = particle({ vx: 400, vy: -300, gravity: 900, drag: 1.5 })
    for (let i = 0; i < fps / 2; i++) q = emitter.step(q, 1000 / fps)
    return q
  }
  const [slow, fast] = [fly(60), fly(120)]
  expect(Math.hypot(slow.x - fast.x, slow.y - fast.y)).toBeLessThan(FRAME_RATE_TOLERANCE_PX)
})

it('throws its count times intensity, rounded up, and a quarter of it under reduced motion', () => {
  fire({}, { intensity: 2 })
  expect(emitter.particles).toHaveLength(28)
  emitter.particles.length = 0
  fire({}, { reduced: true })
  expect(emitter.particles).toHaveLength(4)
})

it('rolls each particle its own speed, life and size inside their ranges, and gives every one a plain number', () => {
  fire({ speed: [100, 200], life: [300, 400], size: [2, 8] })
  const speeds = emitter.particles.map((q) => Math.hypot(q.vx, q.vy))
  const lives = emitter.particles.map((q) => q.life)
  const sizes = emitter.particles.map((q) => q.size)
  for (const [values, min, max] of [[speeds, 100, 200], [lives, 300, 400], [sizes, 2, 8]] as const) {
    expect(new Set(values).size).toBeGreaterThan(1)
    expect(values.every((v) => v >= min - 1e-9 && v <= max + 1e-9)).toBe(true)
  }
  emitter.particles.length = 0
  fire({ speed: 150, life: 350, size: 5 })
  expect(new Set(emitter.particles.map((q) => Math.round(Math.hypot(q.vx, q.vy) * 1e6)))).toEqual(new Set([150e6]))
  expect(emitter.particles.every((q) => q.life == 350 && q.size == 5)).toBe(true)
})

it('drops the oldest particles on the page first once past the cap, whichever emission they belong to', () => {
  lib.config({ maxParticles: 20 })
  fire()
  const first = emitter.particles[0]!.emission
  fire({}, { seed: 2 })
  expect(emitter.particles).toHaveLength(20)
  expect(emitter.particles.filter((q) => q.emission == first)).toHaveLength(6)
  expect(emitter.particles.slice(0, 6).every((q) => q.emission == first)).toBe(true)
})

it('ends its handle when its last particle dies, then lets the canvas and the clock go a second later', async () => {
  let ended = false
  void fire({ life: 200 })!.finished.then(() => (ended = true))
  expect([canvas.isConnected, lib.clock.running]).toEqual([true, true])
  run(180)
  await Promise.resolve()
  expect(ended).toBe(false)
  run(20)
  await Promise.resolve()
  expect([ended, emitter.particles.length]).toEqual([true, 0])
  run(980)
  expect([canvas.removed, lib.clock.running]).toEqual([0, true])
  run(20)
  expect([canvas.removed, lib.clock.running]).toEqual([1, false])
})

it('holds its particles still while time is frozen', () => {
  fire()
  run(40)
  const before = emitter.particles.map((q) => [q.x, q.y])
  lib.time.freeze(200)
  run(100)
  expect(emitter.particles.map((q) => [q.x, q.y])).toEqual(before)
})

it('takes away only its own particles when stopped, and ends its handle', async () => {
  const first = fire()!
  fire({ colors: '#fff' }, { seed: 2 })
  first.cancel()
  await expect(first.finished).resolves.toBeUndefined()
  expect(emitter.particles).toHaveLength(14)
  expect(emitter.particles.every((q) => q.color == '#fff')).toBe(true)
})

it("splits colours on the commas between them, not inside rgb(), and takes the target's colour when it has no background", () => {
  expect(emitter.colorsOf(el as never, 'rgb(1, 2, 3),#fff, hsl(10 20% 30% / 0.5)')).toEqual(['rgb(1, 2, 3)', '#fff', 'hsl(10 20% 30% / 0.5)'])
  expect(emitter.colorsOf(el as never, 'auto')).toEqual(['rgb(10, 20, 30)'])
  fire({ colors: 'rgb(1, 2, 3),#fff' })
  expect(new Set(emitter.particles.map((q) => q.color))).toEqual(new Set(['rgb(1, 2, 3)', '#fff']))
})

it('throws no more than the cap however high the count, and from a target off the page only where the pointer is', () => {
  lib.config({ maxParticles: 20 })
  let draws = 0
  // Stands in for the random numbers and gives up on a runaway loop, which would otherwise never return.
  const rand = () => {
    if (++draws > 1000) throw new Error('too many particles')
    return 0.5
  }
  const p = lib.params(burst, {}, { intensity: 1 }, rand, false)
  burst.play({ index: 0, delay: 0, rand, el } as never, { ...p, count: Infinity } as never)
  expect(emitter.particles).toHaveLength(20)
  emitter.particles.length = 0
  const gone = { ...el, isConnected: false }
  burst.play({ index: 0, delay: 0, rand, el: gone } as never, p as never)
  expect(emitter.particles).toHaveLength(0)
  burst.play({ index: 0, delay: 0, rand, el: gone, event: { type: 'pointerdown', clientX: 40, clientY: 50 } } as never, p as never)
  expect(emitter.particles[0]).toMatchObject({ x: 40, y: 50 })
})
