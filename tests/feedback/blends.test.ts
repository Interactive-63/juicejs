// The named blends: each the data of its catalogue string, defined in one call and playable by name, degrading
// without the groups it names, taking arguments as any named blend does, replaceable, and no name shared with a juice.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeAnimations, fakeTarget, removeAnimationFakes, type FakeAnimation } from '../helpers/fake-animation.js'
import { fresh } from '../helpers/fresh.js'

// Each blend as the catalogue writes it (section 11), with `enter` on the arrive role.
const CATALOGUE: Record<string, string> = {
  tap: 'pop(0.06) blip(high, volume:0.1)',
  success: 'pop(0.1) burst(count:10) blip(mid, slide:1.5) vibrate(10)',
  nope: "shake(6) blip(low, wave:square, volume:0.12) vibrate('10,40,10')",
  thud: 'punch(8) screenShake(4, 180ms) freeze(40) blip(low, slide:0.6) vibrate(20)',
  celebrate: 'pop(0.15) confetti blip(high, slide:1.5, duration:160)',
  attention: 'wiggle(decay:false, repeat:Infinity, repeat-delay:2.5s)',
  pulse: 'scale(0.04, duration:1200, attack:600, ease:ease-in-out, repeat:Infinity)',
  enter: 'fade(0, mode:from, duration:arrive, ease:circ) shift(y:16, mode:from, duration:arrive, ease:circ)',
  pickup: 'pop sparks floatText',
  dismiss: 'squash(0.1) | fade(0, mode:to, duration:160)',
}

let lib: Awaited<ReturnType<typeof fresh>>
let feedback: typeof import('../../src/feedback/index.js')
let parse: typeof import('../../src/dom/parse.js').parse

beforeEach(async () => {
  fakeAnimations()
  lib = await fresh()
  // Loaded after the fresh modules, so they register with and read the same runtime as the test.
  feedback = await import('../../src/feedback/index.js')
  parse = (await import('../../src/dom/parse.js')).parse
})

afterEach(() => {
  removeAnimationFakes()
  vi.restoreAllMocks()
})

// Registers every fired juice group, or all but the ones named.
function register(...leftOut: string[]): void {
  const { appearance, audio, flow, haptics, particles, screen, text, timing, transform } = feedback
  const groups = { appearance, audio, flow, haptics, particles, screen, text, timing, transform }
  for (const [name, group] of Object.entries(groups)) if (!leftOut.includes(name)) lib.use(...group)
}

// Animations made on a target, as stand-ins.
const animationsOn = (el: Element) => (el as unknown as { animations: FakeAnimation[] }).animations

it('holds the ten blends, each the data of its catalogue string', () => {
  register()
  expect(Object.keys(feedback.blends).sort()).toEqual(Object.keys(CATALOGUE).sort())
  for (const [name, text] of Object.entries(CATALOGUE)) expect(feedback.blends[name], name).toEqual(parse(text))
})

it('define(blends) makes each playable by name, and enter runs for the arrive role', () => {
  register()
  lib.define(feedback.blends)
  for (const name of Object.keys(CATALOGUE)) expect(lib.blend(name).spec, name).toEqual(feedback.blends[name])
  const el = fakeTarget()
  lib.play('enter', el)
  expect(animationsOn(el).map((a) => a.effect!.timing.duration)).toEqual([720, 720])
})

it('plays the pop of success with the audio and particles groups left out', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  register('audio', 'particles')
  lib.define(feedback.blends)
  const el = fakeTarget()
  lib.play('success', el)
  expect(animationsOn(el)).toHaveLength(1)
})

it('multiplies a blend by its intensity, and passes other arguments to every juice in it', () => {
  register()
  lib.define(feedback.blends)
  expect(parse('nope(intensity:2)').map((juice) => juice.intensity)).toEqual([2, 2, 2])
  const shift = parse('enter(y:0, x:-16)').find((juice) => juice.type == 'shift')
  expect(shift).toMatchObject({ x: -16, y: 0, duration: 'arrive', mode: 'from' })
})

it('lets a later define() replace a named blend', () => {
  register()
  lib.define(feedback.blends)
  lib.define('tap', [{ type: 'shake' }])
  expect(lib.blend('tap').spec).toEqual([{ type: 'shake' }])
})

it('shares no name with a registered juice', async () => {
  register()
  const motion = await import('../../src/motion/index.js')
  const intent = await import('../../src/intent/index.js')
  lib.use(...[...Object.values(motion), ...Object.values(intent)].filter((value) => (value as { kind?: string })?.kind == 'attached') as never[])
  expect(Object.keys(feedback.blends).filter((name) => lib.lookup(name))).toEqual([])
})

it('throws for a define() given neither a name with a spec nor a plain object', () => {
  expect(() => lib.define([] as never)).toThrow(TypeError)
  expect(() => lib.define(new Map() as never)).toThrow(TypeError)
  expect(() => lib.define({ broken: 3 } as never)).toThrow(TypeError)
})
