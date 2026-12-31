// When a sound may play: never while sound is off or before the visitor's first gesture; at once when it can;
// within 100 ms of a context starting or a file arriving, and never after; the master gain from the feel set;
// the first-gesture listener; and preload() settling whatever fails.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../src/core/random.js'
import type { FiredDef, Handle } from '../../src/core/registry.js'
import { fakeAnimations, removeAnimationFakes, type FakeTimeline } from '../helpers/fake-animation.js'
import { fakeAudio, removeAudioFakes, type FakeAudio } from '../helpers/fake-audio.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>
let timeline: FakeTimeline
let audio: FakeAudio
let sound: FiredDef<any>
let blip: FiredDef<any>
let api: typeof import('../../src/feedback/audio.js')

beforeEach(async () => {
  lib = await fresh()
  timeline = fakeAnimations()
  audio = fakeAudio()
  // Loaded after the fresh modules, so they read the same configuration and feel set as the test.
  ;({ sound } = await import('../../src/feedback/juices/audio/sound.js'))
  ;({ blip } = await import('../../src/feedback/juices/audio/blip.js'))
  api = await import('../../src/feedback/audio.js')
  lib.config({ sound: true })
})

afterEach(() => {
  removeAudioFakes()
  removeAnimationFakes()
})

// Plays a juice once on one target with no delay, its parameters resolved as the runtime does.
function fire(def: FiredDef<any>, spec: object = {}, intensity = 1): Handle | undefined {
  const rand = mulberry32(1)
  const p = lib.params(def, spec, { intensity }, rand, false)
  return def.play({ index: 0, delay: 0, rand } as never, p as never) as Handle | undefined
}

// Lets every pending promise callback run.
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

it('makes and plays nothing while sound is off', async () => {
  lib.config({ sound: false })
  expect(fire(blip)).toBeUndefined()
  expect(fire(sound, { src: 'click.wav' })).toBeUndefined()
  await settle()
  expect([audio.contexts.length, audio.nodes.length]).toEqual([0, 0])
})

it('makes and plays nothing before the first gesture, where the browser can tell', async () => {
  audio.activated = false
  expect(fire(blip)).toBeUndefined()
  await settle()
  expect(audio.contexts).toHaveLength(0)
})

it('plays where the browser cannot tell whether there has been a gesture', async () => {
  audio.activated = undefined
  fire(blip)
  await settle()
  expect(audio.started('oscillator')).toHaveLength(1)
})

it('plays at once when the context runs, through one context', async () => {
  fire(blip)
  fire(blip)
  await settle()
  expect(audio.contexts).toHaveLength(1)
  expect(audio.started('oscillator')).toHaveLength(2)
})

it('plays once a starting context runs inside 100 ms', async () => {
  audio.startState = 'suspended'
  fire(blip)
  await timeline.advance(60)
  expect(audio.started('oscillator')).toHaveLength(0)
  await audio.run()
  expect(audio.started('oscillator')).toHaveLength(1)
})

it('drops the sound when the context takes longer than 100 ms to run, and its handle ends', async () => {
  audio.startState = 'suspended'
  const handle = fire(blip)!
  let ended = false
  void handle.finished.then(() => (ended = true))
  await timeline.advance(100)
  expect(ended).toBe(true)
  await audio.run()
  expect(audio.started('oscillator')).toHaveLength(0)
})

it('plays a file that arrives inside 100 ms and skips one that arrives later', async () => {
  audio.held.add('early.wav').add('late.wav')
  fire(sound, { src: 'early.wav' })
  await timeline.advance(60)
  await audio.release('early.wav')
  expect(audio.started('source')).toHaveLength(1)
  fire(sound, { src: 'late.wav' })
  await timeline.advance(100)
  await audio.release('late.wav')
  expect(audio.started('source')).toHaveLength(1)
})

it('plays a name given to sounds() from its file', async () => {
  api.sounds({ click: 'click.wav' })
  fire(sound, { src: 'click' })
  await settle()
  expect(audio.started('source')[0]!.buffer).toEqual({ decoded: 'click.wav' })
})

it("sets the master gain from the feel set's volume at each play, and each sound's own volume follows intensity", async () => {
  lib.feel({ volume: 0.3 })
  fire(blip, {}, 0.5)
  await settle()
  const [master, own] = audio.nodes.filter((node) => node.kind == 'gain')
  expect(master!.gain.value).toBe(0.3)
  expect(own!.gain.events[1]).toEqual(['linear', 0.1, 0.002])
  lib.feel({ volume: 0.6 })
  fire(sound, { src: 'click.wav', volume: 0.5 }, 2)
  await settle()
  expect(master!.gain.value).toBe(0.6)
  expect(audio.nodes.filter((node) => node.kind == 'gain').at(-1)!.gain.value).toBe(1)
})

it('starts the context inside the first gesture once sound is asked for, and stops listening once it runs', async () => {
  api.sounds({ click: 'click.wav' })
  expect([...audio.listeners.keys()].sort()).toEqual(['click', 'keydown', 'pointerup', 'touchend'])
  audio.startState = 'suspended'
  audio.listeners.get('pointerup')!(new Event('pointerup'))
  expect(audio.contexts).toHaveLength(1)
  await audio.run()
  expect(audio.listeners.size).toBe(0)
})

it('makes no context in the first gesture while sound is off', () => {
  lib.config({ sound: false })
  api.sounds({ click: 'click.wav' })
  audio.listeners.get('click')!(new Event('click'))
  expect(audio.contexts).toHaveLength(0)
  expect(audio.listeners.size).toBe(4)
})

it('preload settles, without rejecting, when a file fails, and the files it loaded play at once', async () => {
  audio.failing.add('missing.wav')
  api.sounds({ click: 'click.wav' })
  await expect(api.preload('click', 'missing.wav')).resolves.toBeUndefined()
  fire(sound, { src: 'missing.wav' })
  fire(sound, { src: 'click' })
  await settle()
  expect(audio.started('source')).toHaveLength(1)
})

it('tries a file that failed to load again on the next play', async () => {
  audio.failing.add('flaky.wav')
  await api.preload('flaky.wav')
  audio.failing.clear()
  fire(sound, { src: 'flaky.wav' })
  await settle()
  expect(audio.started('source')).toHaveLength(1)
})
