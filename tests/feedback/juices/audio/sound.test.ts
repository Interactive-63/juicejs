// sound: its rate from its pitch and the feel set's, a panner only when panned, a delay through the run's
// wait, stopping the source when cancelled, and nothing without a src.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { FiredDef, Handle } from '../../../../src/core/registry.js'
import { fakeAnimations, removeAnimationFakes } from '../../../helpers/fake-animation.js'
import { fakeAudio, removeAudioFakes, type FakeAudio } from '../../../helpers/fake-audio.js'
import { fresh } from '../../../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let audio: FakeAudio
let sound: FiredDef<any>

beforeEach(async () => {
  lib = await fresh()
  fakeAnimations()
  audio = fakeAudio()
  // Loaded after the fresh modules, so it reads the same configuration and feel set as the test.
  ;({ sound } = await import('../../../../src/feedback/juices/audio/sound.js'))
  lib.config({ sound: true })
})

afterEach(() => {
  removeAudioFakes()
  removeAnimationFakes()
})

// Plays sound once with no delay, its parameters resolved as the runtime does.
function fire(spec: object = {}): Handle | undefined {
  const rand = mulberry32(1)
  return sound.play({ index: 0, delay: 0, rand } as never, lib.params(sound, spec, { intensity: 1 }, rand, false) as never) as Handle | undefined
}

// Lets every pending promise callback run.
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

it("plays at its pitch times the feel set's, and rolls the default pitch inside its range", async () => {
  lib.feel({ pitch: 2 })
  fire({ src: 'a.wav', pitch: 1.1 })
  fire({ src: 'a.wav' })
  await settle()
  const [given, rolled] = audio.started('source')
  expect(given!.playbackRate.value).toBeCloseTo(2.2)
  expect(rolled!.playbackRate.value).toBeGreaterThanOrEqual(0.96 * 2)
  expect(rolled!.playbackRate.value).toBeLessThanOrEqual(1.04 * 2)
})

it('makes a panner only when pan is set', async () => {
  fire({ src: 'a.wav' })
  await settle()
  expect(audio.nodes.filter((node) => node.kind == 'panner')).toHaveLength(0)
  fire({ src: 'a.wav', pan: -0.5 })
  await settle()
  const panners = audio.nodes.filter((node) => node.kind == 'panner')
  expect(panners.map((node) => node.pan.value)).toEqual([-0.5])
  expect(panners[0]!.outputs[0]).toBe(audio.nodes[0])
})

it('stops the source when cancelled, and its handle ends', async () => {
  const handle = fire({ src: 'a.wav' })!
  await settle()
  const [source] = audio.started('source')
  handle.cancel()
  await expect(handle.finished).resolves.toBeUndefined()
  expect(source!.stops).toHaveLength(1)
})

it("ends its handle on the source's ended event", async () => {
  const handle = fire({ src: 'a.wav' })!
  await settle()
  let ended = false
  void handle.finished.then(() => (ended = true))
  audio.started('source')[0]!.onended!()
  await settle()
  expect(ended).toBe(true)
})

it('waits for its delay through the run before it starts', async () => {
  const rand = mulberry32(1)
  let waited: (() => Handle | void) | undefined
  const ctx = { index: 0, delay: 200, rand, after: (fn: () => Handle | void) => ((waited = fn), { finished: Promise.resolve() }) }
  sound.play(ctx as never, lib.params(sound, { src: 'a.wav' }, { intensity: 1 }, rand, false) as never)
  await settle()
  expect(audio.contexts).toHaveLength(0)
  waited!()
  await settle()
  expect(audio.started('source')).toHaveLength(1)
})

it('plays nothing without a src', async () => {
  expect(fire()).toBeUndefined()
  await settle()
  expect(audio.contexts).toHaveLength(0)
})
