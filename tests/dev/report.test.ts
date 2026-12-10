// The feel report's figures, checked against the spring itself rather than the sums that made them.
import { beforeEach, describe, expect, it } from 'vitest'
import { feel } from '../../src/core/feel.js'
import { use } from '../../src/core/registry.js'
import { report, type JuiceReport, type SpringReport } from '../../src/dev/report.js'
import '../../src/dom/index.js'
import { define } from '../../src/feedback/blend.js'
import { blends, text, transform } from '../../src/feedback/index.js'
import { springAt } from '../../src/motion/spring.js'

const SAMPLES_MS = 3000

// The furthest a spring goes from 0 towards 1, and when, found by looking at every millisecond.
function watched(spring: string): { far: number; at: number } {
  let far = 0
  let at = 0
  for (let ms = 0; ms <= SAMPLES_MS; ms++) {
    const value = springAt(spring, ms)
    if (value > far) [far, at] = [value, ms]
  }
  return { far, at }
}

beforeEach(() => {
  use(...transform, ...text)
  define(blends)
})

describe('report', () => {
  it.each(['468 0.18', '331 0.36', '281 0.66', '200 0.9'])('gives the overshoot and peak the spring "%s" really has', (spring) => {
    const { overshoot, peak } = report(spring) as SpringReport
    const { far, at } = watched(spring)
    expect(overshoot).toBeCloseTo(far - 1, 3)
    expect(Math.abs(peak - at)).toBeLessThanOrEqual(1)
  })

  it.each(['574 0', '574 -0.5'])('gives no overshoot for "%s", which has no bounce', (spring) => {
    expect(report(spring)).toMatchObject({ overshoot: 0, peak: 0 })
  })

  it('gives a settle time after which the spring stays put', () => {
    const { settle } = report('468 0.18') as SpringReport
    for (let ms = settle; ms < settle + 500; ms++) expect(Math.abs(springAt('468 0.18', ms) - 1)).toBeLessThan(0.0011)
    expect(Math.abs(springAt('468 0.18', settle - 60) - 1)).toBeGreaterThan(0.0005)
  })

  it('writes the same spring as stiffness and damping', () => {
    expect(report('468 0.18')).toMatchObject({ stiffness: 180, damping: 0.82 })
  })

  it('reads a role from the live feel set', () => {
    expect(report('open')).toMatchObject({ response: 468, bounce: 0.18 })
    feel({ open: { response: 200, bounce: 0 } })
    expect(report('open')).toMatchObject({ response: 200, bounce: 0 })
    feel({ open: { response: 468, bounce: 0.18 } })
  })

  it('reports each spring of a blend, by name, as text or as data, and leaves out juices with none', () => {
    const expected = [{ type: 'pop', response: 281, bounce: 0.66 }]
    expect(report('tap')).toMatchObject(expected)
    expect(report('pop shake')).toMatchObject(expected)
    expect(report([{ type: 'pop' }, { type: 'shake' }])).toMatchObject(expected)
    expect((report('pop(ease:spring(300, 0.1)) pop(ease:travel)') as JuiceReport[]).map((one) => one.response)).toEqual([300, 341])
    expect(report([{ type: 'roll' }])).toMatchObject([{ type: 'roll', response: 482 }])
  })
})
