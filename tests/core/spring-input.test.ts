// Spring inputs: a spec, each spring role read live, the 'response bounce' string, clamping and the fallback.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fresh } from '../helpers/fresh.js'

const SPRING_ROLES = ['press', 'snap', 'travel', 'open', 'follow'] as const

// A fresh feel set and resolveSpring from the same module graph.
async function load() {
  const { feel } = await fresh()
  const { resolveSpring, SPRING_BOUNCE_MAX, SPRING_RESPONSE_MIN } = await import('../../src/core/spring-input.js')
  return { feel, resolveSpring, SPRING_BOUNCE_MAX, SPRING_RESPONSE_MIN }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('resolveSpring', () => {
  it('returns a spec in range as it is', async () => {
    const { resolveSpring } = await load()
    const spec = { response: 300, bounce: 0.2 }
    expect(resolveSpring(spec)).toBe(spec)
  })

  it('reads each spring role from the live feel set when called', async () => {
    const { feel, resolveSpring } = await load()
    for (const role of SPRING_ROLES) expect(resolveSpring(role)).toEqual(feel()[role])
    feel({ travel: { response: 200, bounce: 0.5 } })
    expect(resolveSpring('travel')).toEqual({ response: 200, bounce: 0.5 })
  })

  it('defaults to the snap role', async () => {
    const { feel, resolveSpring } = await load()
    expect(resolveSpring()).toEqual(feel().snap)
  })

  it('reads a "response bounce" string', async () => {
    const { resolveSpring } = await load()
    expect(resolveSpring('300 0.2')).toEqual({ response: 300, bounce: 0.2 })
    expect(resolveSpring('  450   -0.5 ')).toEqual({ response: 450, bounce: -0.5 })
  })

  it('clamps an out-of-range value with one warning', async () => {
    const { resolveSpring, SPRING_BOUNCE_MAX, SPRING_RESPONSE_MIN } = await load()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveSpring('4 3')).toEqual({ response: SPRING_RESPONSE_MIN, bounce: SPRING_BOUNCE_MAX })
    resolveSpring('4 3')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('falls back to the snap role with one warning for anything else, and never throws', async () => {
    const { feel, resolveSpring } = await load()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const bad: unknown[] = ['bouncy', '300', '300 0.2 1', 'quick', 'constructor', '300 abc', { response: 300 }, null, 42]
    for (const input of bad) expect(resolveSpring(input as string)).toEqual(feel().snap)
    resolveSpring('bouncy')
    // One warning per message: the spec missing its bounce and null are both described as an object.
    expect(warn).toHaveBeenCalledTimes(8)
  })
})
