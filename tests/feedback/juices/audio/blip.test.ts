// blip: the note's frequency or the one given, times the feel set's pitch, sliding exponentially to `slide`
// times it over the duration, with the gain's attack and fade to silence.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { FiredDef } from '../../../../src/core/registry.js'
import { fakeAnimations, removeAnimationFakes } from '../../../helpers/fake-animation.js'
import { fakeAudio, removeAudioFakes, type FakeAudio, type FakeNode } from '../../../helpers/fake-audio.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let audio: FakeAudio
let blip: FiredDef<any>

beforeEach(async () => {
  lib = await fresh()
  fakeAnimations()
  audio = fakeAudio()
  // Loaded after the fresh modules, so it reads the same configuration and feel set as the test.
  ;({ blip } = await import('../../../../src/feedback/juices/audio/blip.js'))
  lib.config({ sound: true })
})

afterEach(() => {
  removeAudioFakes()
  removeAnimationFakes()
})

// Plays blip once with no delay and returns its oscillator once it has started.
async function oscillatorOf(spec: object = {}): Promise<FakeNode> {
  const rand = mulberry32(1)
  blip.play({ index: 0, delay: 0, rand } as never, lib.params(blip, spec, { intensity: 1 }, rand, false) as never)
  await new Promise((resolve) => setTimeout(resolve, 0))
  return audio.started('oscillator').at(-1)!
}

it("plays each note's frequency, or the one given, as a triangle wave by default", async () => {
  const mid = await oscillatorOf()
  expect([mid.type, mid.frequency.events[0]]).toEqual(['triangle', ['set', 440, 0]])
  expect((await oscillatorOf({ note: 'low' })).frequency.events[0]![1]).toBe(220)
  expect((await oscillatorOf({ note: 'high', wave: 'square' })).frequency.events[0]![1]).toBe(880)
  expect((await oscillatorOf({ note: 'high', freq: 300 })).frequency.events[0]![1]).toBe(300)
  expect((await oscillatorOf({ wave: 'square' })).type).toBe('square')
})

it('slides exponentially to slide times its frequency over the duration, and stops then', async () => {
  const rising = await oscillatorOf({ slide: 1.5, duration: 160 })
  expect(rising.frequency.events[1]![0]).toBe('exponential')
  expect(rising.frequency.events[1]![1]).toBeCloseTo(660)
  expect(rising.frequency.events[1]![2]).toBeCloseTo(0.16)
  expect(rising.stops).toEqual([0.16])
})

it("multiplies its frequency by the feel set's pitch", async () => {
  lib.feel({ pitch: 0.5 })
  expect((await oscillatorOf({ note: 'high' })).frequency.events[0]![1]).toBe(440)
})

it('rises to its volume in 2 ms and fades exponentially to silence by the end of its duration', async () => {
  const oscillator = await oscillatorOf()
  const gain = oscillator.outputs[0]!
  expect(gain.gain.events).toEqual([
    ['set', 0, 0],
    ['linear', 0.2, 0.002],
    ['exponential', 0.0001, 0.08],
  ])
  expect(gain.outputs[0]).toBe(audio.nodes[0])
})
