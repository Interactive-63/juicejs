// The pulse helper's three shapes, a hold forcing the rise to the peak, and the oscillation helpers ending at rest.
import { describe, expect, it } from 'vitest'
import { pulse, sine, wave } from '../../src/feedback/pulse.js'

const PEAK = { transform: 'scale(1.2)' }

describe('pulse', () => {
  it('is rest, peak at attack / duration reached on ease-out, then rest on the juice ease', () => {
    expect(pulse({ hold: false }, PEAK, { mode: 'pulse', attack: 75, duration: 300, ease: 'back' })).toEqual([
      { easing: 'ease-out' },
      { transform: 'scale(1.2)', offset: 0.25, easing: 'back' },
      {},
    ])
  })

  it('puts the peak at the start when there is no duration, so the offset is never out of range', () => {
    expect(pulse({ hold: false }, PEAK, { mode: 'pulse', attack: 0, duration: 0 })[1]!.offset).toBe(0)
  })

  it('is peak to rest in from, and rest to peak in to', () => {
    expect(pulse({ hold: false }, PEAK, { mode: 'from', attack: 75, duration: 300 })).toEqual([PEAK, {}])
    expect(pulse({ hold: false }, PEAK, { mode: 'to', attack: 75, duration: 300 })).toEqual([{}, PEAK])
  })

  it('goes rest to peak in a hold, whatever the mode', () => {
    for (const mode of ['pulse', 'from', 'to'] as const) {
      expect(pulse({ hold: true }, PEAK, { mode, attack: 75, duration: 300 })).toEqual([{}, PEAK])
    }
  })
})

describe('oscillations', () => {
  it('samples a sine at quarter cycles, shrinking with decay, eased between samples and ending at rest', () => {
    const frames = sine(1, true, (value) => ({ transform: `${value}` }))
    expect(frames.map((frame) => frame.transform)).toEqual(['0', String(0.75 ** 2), '0', String(-(0.25 ** 2)), undefined])
    expect(frames.slice(0, -1).every((frame) => frame.easing == 'ease-in-out')).toBe(true)
    expect(frames.at(-1)).toEqual({})
  })

  it('keeps a constant amplitude without decay', () => {
    const frames = sine(2, false, (value) => ({ transform: `${value}` }))
    expect(frames).toHaveLength(9)
    expect(frames.map((frame) => frame.transform)).toEqual(['0', '1', '0', '-1', '0', '1', '0', '-1', undefined])
  })

  it('always ends at rest, even with too few keyframes for a shape', () => {
    expect(wave(0, true, () => ({ transform: 'x' }))).toEqual([{}])
    expect(wave(1, true, () => ({ transform: 'x' }))).toEqual([{}])
  })
})
