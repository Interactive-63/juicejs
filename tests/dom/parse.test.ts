// The attribute syntax: the contract's example table, each reading rule, named blend expansion, error
// positions, attached arguments, and blend() and define() reading text once the parser has loaded.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let parse: typeof import('../../src/dom/parse.js').parse
let parseArgs: typeof import('../../src/dom/parse.js').parseArgs
let warnings: string[]

// A fired juice that only names its arguments, for the parser to map values in order to.
const fired = (name: string, args: string[]) => ({ name, kind: 'fired' as const, defaults: {}, args, reduced: 'safe' as const, play() {} })

beforeEach(async () => {
  lib = await fresh()
  ;({ parse, parseArgs } = await import('../../src/dom/parse.js'))
  const { transform } = await import('../../src/feedback/juices/transform/index.js')
  lib.use(...transform, fired('blip', ['note']), fired('burst', ['count']), fired('vibrate', ['pattern']))
  warnings = []
  vi.spyOn(console, 'warn').mockImplementation((message: string) => void warnings.push(message))
})

afterEach(() => vi.restoreAllMocks())

describe("the contract's examples", () => {
  it('reads a bare name', () => {
    expect(parse('pop')).toEqual([{ type: 'pop' }])
  })

  it('reads two juices in one step', () => {
    expect(parse('pop blip(high)')).toEqual([{ type: 'pop' }, { type: 'blip', note: 'high' }])
  })

  it('reads a second step after |', () => {
    expect(parse('shake(6, 300ms) | pop')).toEqual([
      { type: 'shake', amp: 6, duration: 300 },
      { type: 'pause', duration: 0 },
      { type: 'pop' },
    ])
  })

  it('reads a range and a value holding colons', () => {
    expect(parse('shake(amp:4..7, target:channel:screen)')).toEqual([{ type: 'shake', amp: [4, 7], target: 'channel:screen' }])
  })

  it('reads a quoted value', () => {
    expect(parse("burst(count:20, target:'within:.icon, .badge')")).toEqual([
      { type: 'burst', count: 20, target: 'within:.icon, .badge' },
    ])
  })

  it('expands a named blend, multiplying intensity', () => {
    lib.define('nope', [{ type: 'shake', amp: 6 }, { type: 'vibrate', pattern: '10,40,10' }])
    expect(parse('nope(intensity:2)')).toEqual([
      { type: 'shake', amp: 6, intensity: 2 },
      { type: 'vibrate', pattern: '10,40,10', intensity: 2 },
    ])
  })

  it('reads Infinity as a number and a kebab-case key in camelCase', () => {
    expect(parse('wiggle(repeat:Infinity, repeat-delay:2.5s)')).toEqual([{ type: 'wiggle', repeat: Infinity, repeatDelay: 2500 }])
  })

  it('reads a spring ease written as a call', () => {
    expect(parse('pop(ease:spring(281, 0.66))')).toEqual([{ type: 'pop', ease: 'spring(281, 0.66)' }])
  })

  it('reads attached arguments with a spring written as two numbers', () => {
    const drag = { name: 'drag', kind: 'attached' as const, layer: 'intent' as const, defaults: {}, args: ['axis'], reduced: 'instant' as const, attach: () => () => {} }
    expect(parseArgs('x, spring:300 0.2', drag)).toEqual({ axis: 'x', spring: '300 0.2' })
  })

  it('makes an unreadable value a no-op with one warning naming the position', () => {
    expect(parse('pop(')).toEqual([])
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('"pop("')
    expect(warnings[0]).toContain('position 4')
  })
})

describe('reading values', () => {
  it('applies units: s to ms, ms, px and deg stripped, % kept as text', () => {
    expect(parse('shift(x:12px, y:-4, duration:0.3s, delay:40ms, ease:circ)')).toEqual([
      { type: 'shift', x: 12, y: -4, duration: 300, delay: 40, ease: 'circ' },
    ])
    expect(parse('rotate(angle:15deg)')).toEqual([{ type: 'rotate', angle: 15 }])
    expect(parse('shift(x:50%)')).toEqual([{ type: 'shift', x: '50%' }])
  })

  it('reads true and false as booleans and any other word as text', () => {
    expect(parse('wiggle(decay:false, axis:y)')).toEqual([{ type: 'wiggle', decay: false, axis: 'y' }])
  })

  it('reads a word that starts with a number as text', () => {
    expect(parse('shift(x:100vh)')).toEqual([{ type: 'shift', x: '100vh' }])
  })

  it('splits a key from its value on the first colon only', () => {
    expect(parse('pop(target:closest:.card)')).toEqual([{ type: 'pop', target: 'closest:.card' }])
  })

  it('takes an explicit pause with its duration', () => {
    expect(parse('pop pause(200) shake')).toEqual([{ type: 'pop' }, { type: 'pause', duration: 200 }, { type: 'shake' }])
  })

  it('lets a keyed argument win over the same one given in order', () => {
    expect(parse('shake(6, amp:4)')).toEqual([{ type: 'shake', amp: 4 }])
  })

  it('keeps keyed arguments of a juice that is not registered and drops the values in order', () => {
    expect(parse('sparkle(3, count:8)')).toEqual([{ type: 'sparkle', count: 8 }])
  })

  it('reads blank text as an empty blend without a warning', () => {
    expect(parse('  ')).toEqual([])
    expect(warnings).toEqual([])
  })
})

describe('named blends', () => {
  it('puts its defaults under each juice and multiplies its own intensity in, leaving pauses alone', () => {
    lib.define('thump', [{ type: 'pop', intensity: 0.5 }, { type: 'pause', duration: 100 }, { type: 'shake' }], {
      intensity: 2,
      defaults: { duration: 200 },
    })
    expect(parse('thump(intensity:3, delay:50)')).toEqual([
      { type: 'pop', duration: 200, delay: 50, intensity: 3 },
      { type: 'pause', duration: 100 },
      { type: 'shake', duration: 200, delay: 50, intensity: 6 },
    ])
  })

  it('multiplies an intensity pair end by end', () => {
    lib.define('soft', [{ type: 'pop', intensity: [0.5, 1] }])
    expect(parse('soft(intensity:2)')).toEqual([{ type: 'pop', intensity: [1, 2] }])
    expect(parse('soft(intensity:1..3)')).toEqual([{ type: 'pop', intensity: [0.5, 3] }])
  })

  it('expands in place beside other calls', () => {
    lib.define('tap', [{ type: 'pop', amount: 0.06 }])
    expect(parse('tap shake')).toEqual([{ type: 'pop', amount: 0.06 }, { type: 'shake' }])
  })
})

describe('errors', () => {
  it.each([
    ['pop(', 4],
    ['shake(amp:4, 300)', 13],
    ["burst(target:'x", 13],
    ['pop |', 5],
    ['pop)', 3],
    ['shake(4..)', 9],
  ])('%s is unreadable at %i', (value, position) => {
    expect(parse(value)).toEqual([])
    expect(warnings[0]).toContain(`position ${position}`)
  })

  it('refuses a value in order given to a named blend', () => {
    lib.define('nope', [{ type: 'shake' }])
    expect(parse('nope(2)')).toEqual([])
    expect(warnings[0]).toContain('position 4')
  })

  it('makes unreadable attached arguments undefined', () => {
    const def = { name: 'near', kind: 'attached' as const, layer: 'intent' as const, defaults: {}, reduced: 'same' as const, attach: () => () => {} }
    expect(parseArgs('radius:', def)).toBeUndefined()
    expect(parseArgs('', def)).toEqual({})
  })
})

describe('the runtime reading text', () => {
  it('reads text in blend() and define() once the parser has loaded', () => {
    expect(lib.blend('pop | shake').spec).toEqual([{ type: 'pop' }, { type: 'pause', duration: 0 }, { type: 'shake' }])
    lib.define('nope', 'shake(6) pop')
    expect(lib.blend('nope').spec).toEqual([{ type: 'shake', amp: 6 }, { type: 'pop' }])
    expect(lib.defined('nope')?.[0]).toEqual([{ type: 'shake', amp: 6 }, { type: 'pop' }])
  })

  it('gives a defined name its own blend rather than reading it', () => {
    lib.define('pop', [{ type: 'pop', amount: 0.3 }])
    expect(lib.blend('pop')).toBe(lib.blend('pop'))
    expect(lib.blend('pop').spec).toEqual([{ type: 'pop', amount: 0.3 }])
  })
})
