// toward's comparison: numbers as numbers, text as text with its runs of digits as numbers, and equal values.
import { describe, expect, it } from 'vitest'
import { direction } from '../../src/intent/toward.js'

describe('direction', () => {
  it('compares numbers as numbers', () => {
    expect(direction('2', '10')).toBe(1)
    expect(direction('10', '2')).toBe(-1)
    expect(direction('-1', '0.5')).toBe(1)
  })

  it('compares text as text', () => {
    expect(direction('about', 'contact')).toBe(1)
    expect(direction('contact', 'about')).toBe(-1)
  })

  it('compares runs of digits inside text as numbers', () => {
    expect(direction('tab-2', 'tab-10')).toBe(1)
    expect(direction('step-10', 'step-9')).toBe(-1)
  })

  it('gives no direction for an equal value', () => {
    expect(direction('3', '3')).toBe(0)
    expect(direction('3', '3.0')).toBe(0)
    expect(direction('tab-2', 'tab-2')).toBe(0)
  })

  it('reads a blank value as text, not as zero', () => {
    expect(direction('', '1')).toBe(1)
    expect(direction('1', '')).toBe(-1)
  })
})
