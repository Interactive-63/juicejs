// Parameter resolution: the order settings apply in, keys a juice does not know,
// number pairs and the ones a juice keeps raw, the intensity product and scales, the duration scale, and a spring's duration.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FiredDef } from '../../src/core/registry.js'
import { shift } from '../../src/feedback/juices/transform/shift.js'
import { fresh } from '../helpers/fresh.js'
import { keyframesOf } from '../helpers/juice.js'

let lib: Awaited<ReturnType<typeof fresh>>

const JUICE: FiredDef<{ x: number; y: number | string; attack: number }> = {
  name: 'test',
  kind: 'fired',
  defaults: { x: 4, y: 2, attack: 50, duration: 200, delay: 10 },
  scales: ['x', 'y'],
  reduced: 'reduce',
  play() {},
}

// A generator that gives the listed numbers in turn.
function sequence(...numbers: number[]): () => number {
  let i = 0
  return () => numbers[i++ % numbers.length]!
}

beforeEach(async () => {
  lib = await fresh()
})

describe('order', () => {
  it('starts from the defaults, then the blend defaults, then the spec', () => {
    const p = lib.params(JUICE, { x: 8 }, { intensity: 1, defaults: { delay: 30, duration: 500 } }, Math.random, false)
    expect([p.x, p.y, p.delay, p.duration, p.attack]).toEqual([8, 2, 30, 500, 50])
    expect([p.repeat, p.repeatDelay, p.chance, p.cooldown, p.stagger, p.target, p.mode]).toEqual([0, 0, 1, 0, 0, 'self', 'pulse'])
  })

  it('leaves a key the juice does not know unread', () => {
    expect(keyframesOf(shift, { x: 5, amount: 3, angle: 40 }).frames).toEqual(keyframesOf(shift, { x: 5 }).frames)
  })
})

describe('number pairs', () => {
  it('rolls each pair with the run generator, and again on the next resolution', () => {
    const rand = sequence(0.25, 0.75, 0.5, 0)
    const spec = { x: [0, 100], duration: [100, 300] }
    const first = lib.params(JUICE, spec, { intensity: 1 }, rand, false)
    const second = lib.params(JUICE, spec, { intensity: 1 }, rand, false)
    expect([first.x, first.duration]).toEqual([25, 250])
    expect([second.x, second.duration]).toEqual([50, 100])
  })

  it('leaves a pair the juice names in raw as written, and still rolls the others', () => {
    const p = lib.params({ ...JUICE, raw: ['y'] }, { x: [0, 100], y: [10, 20] }, { intensity: 1 }, () => 0.5, false)
    expect([p.x, p.y]).toEqual([50, [10, 20]])
  })

  it('leaves a target given as a list of objects alone', () => {
    const targets = [{ id: 'a' }, { id: 'b' }]
    expect(lib.params(JUICE, { target: targets }, { intensity: 1 }, Math.random, false).target).toBe(targets)
  })
})

describe('intensity', () => {
  it('is spec x blend x play x the feel role, and scales only the listed numbers', () => {
    lib.feel({ intensity: 0.5 })
    const p = lib.params(JUICE, { intensity: 2, y: '50%' }, { intensity: 3 }, Math.random, false)
    expect(p.intensity).toBe(3)
    expect(p.x).toBe(12)
    expect(p.y).toBe('50%')
    expect(p.attack).toBe(50)
  })

  it('takes the reduced intensity and drops repeats for a reduce juice under reduced motion only', () => {
    const reduced = lib.params(JUICE, { repeat: 3 }, { intensity: 1 }, Math.random, true)
    expect([reduced.intensity, reduced.x, reduced.repeat]).toEqual([0.25, 1, 0])
    const safe = lib.params({ ...JUICE, reduced: 'safe' }, { repeat: 3 }, { intensity: 1 }, Math.random, true)
    expect([safe.intensity, safe.repeat]).toEqual([1, 3])
  })
})

describe('time', () => {
  it('multiplies duration, delay, repeatDelay and stagger by the duration scale, and nothing else', () => {
    lib.config({ durationScale: 2 })
    const p = lib.params(JUICE, { repeatDelay: 40, stagger: 5 }, { intensity: 1 }, Math.random, false)
    expect([p.duration, p.delay, p.repeatDelay, p.stagger, p.attack]).toEqual([400, 20, 80, 10, 50])
  })

  it('holds the attack to the duration, however short the duration or low the duration scale', () => {
    expect(lib.params(JUICE, { duration: 30 }, { intensity: 1 }, Math.random, false).attack).toBe(30)
    lib.config({ durationScale: 0.2 })
    expect(lib.params(JUICE, {}, { intensity: 1 }, Math.random, false).attack).toBe(40)
    lib.config({ durationScale: 0 })
    const p = lib.params(JUICE, {}, { intensity: 1 }, Math.random, false)
    expect([p.duration, p.attack]).toEqual([0, 0])
  })

  it('gives a spring ease with no duration the settle time plus the attack, before the duration scale', () => {
    const settle = lib.ease('spring(281, 0.66)')[1]!
    const springy = { ...JUICE, defaults: { attack: 60, ease: 'spring(281, 0.66)' } }
    expect(lib.params(springy, {}, { intensity: 1 }, Math.random, false).duration).toBeCloseTo(settle + 60, 9)
    expect(lib.params(springy, { duration: 900 }, { intensity: 1 }, Math.random, false).duration).toBe(900)
    lib.config({ durationScale: 0.5 })
    expect(lib.params(springy, {}, { intensity: 1 }, Math.random, false).duration).toBeCloseTo((settle + 60) / 2, 9)
  })
})

describe('time roles', () => {
  it("gives a plain ease the settle time of the juice's own spring when neither has a duration", () => {
    const spring = { ...JUICE, defaults: { x: 4, y: 2, attack: 50, ease: 'spring(300, 0.2)' } }
    const own = lib.params(spring, {}, { intensity: 1 }, Math.random, false).duration
    expect(own).toBeGreaterThan(50)
    expect(lib.params(spring, { ease: 'ease-out' }, { intensity: 1 }, Math.random, false).duration).toBe(own)
  })

  it('reads a duration or a stagger named as a time role from the feel set at each play, before the duration scale', () => {
    const roles = { quick: 240, slide: 320, arrive: 720, stagger: 90 }
    for (const [role, ms] of Object.entries(roles)) {
      const p = lib.params(JUICE, { duration: role, stagger: role }, { intensity: 1 }, Math.random, false)
      expect([p.duration, p.stagger], role).toEqual([ms, ms])
    }
    lib.feel({ arrive: 500 })
    lib.config({ durationScale: 0.5 })
    expect(lib.params(JUICE, { duration: 'arrive' }, { intensity: 1 }, Math.random, false).duration).toBe(250)
  })

  it('gives any other text the juice its own default, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const p = lib.params(JUICE, { duration: 'slow', stagger: 'wide' }, { intensity: 1 }, Math.random, false)
    expect([p.duration, p.stagger]).toEqual([200, 0])
    expect(warn).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })
})
