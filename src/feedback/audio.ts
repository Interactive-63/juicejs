// Sound for the audio juices, with sounds() and preload(): names for files, each file fetched and decoded once,
// the one audio context and its master gain, and the rules for when a sound may play.
import { config } from '../core/config.js'
import { feel } from '../core/feel.js'
import type { Handle } from '../core/registry.js'
import { warn } from '../core/warn.js'

/** Makes a sound's nodes on the context, connected to `out`, and returns the started source. */
export type Start = (ac: AudioContext, out: AudioNode, buffer?: AudioBuffer) => AudioScheduledSourceNode

// How long a sound may wait for the context to start or its file to arrive: a late sound is worse than none.
export const LATE_MS = 100
// The rate files are decoded at, on an offline context that needs no gesture; a playing context resamples.
const DECODE_RATE = 44100
// The visitor's first gesture, any of which may start the context.
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown']

const names: Record<string, string> = {}
const buffers = new Map<string, Promise<AudioBuffer>>()
let decoder: OfflineAudioContext | undefined
let live: AudioContext | undefined
let master: GainNode | undefined
let listening = false

// The answer to an ending that needs none.
function noop(): void {}

// Names sound files, so a juice can say `sound(click)`. A name given again points to the new file.
export function sounds(map: Record<string, string>): void {
  Object.assign(names, map)
  listen()
}

// Fetches and decodes sounds ahead, by name or URL, so their first play is not late. Settles once every one
// has, and never rejects: a file that fails is a development warning.
export function preload(...list: string[]): Promise<void> {
  listen()
  return Promise.all(list.map((name) => load(name).catch(noop))).then(noop)
}

// The decoded file for a name or URL, fetched once and kept. A failed load is forgotten, so the next play tries
// again.
function load(name: string): Promise<AudioBuffer> {
  const url = names[name] ?? name
  let buffer = buffers.get(url)
  if (!buffer) {
    buffer = fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => (decoder ??= new OfflineAudioContext(1, 1, DECODE_RATE)).decodeAudioData(data))
    buffers.set(url, buffer)
    buffer.catch((error) => {
      buffers.delete(url)
      if (process.env.NODE_ENV !== 'production') warn(`The sound ${url} could not be loaded, so it does not play.`, error)
    })
  }
  return buffer
}

// The one audio context, made the first time a sound may play, with the master gain every sound goes through.
function context(): AudioContext {
  if (!live) {
    live = new AudioContext()
    master = live.createGain()
    master.connect(live.destination)
  }
  return live
}

// Starts the context inside the visitor's first gesture, while sound is on, and stops listening once it runs.
// Without this a page whose sounds all fire on load or inview would never sound where a gesture is needed.
function wake(): void {
  if (config().sound) {
    context()
      .resume()
      .then(() => live!.state == 'running' && GESTURES.forEach((type) => document.removeEventListener(type, wake, true)), noop)
  }
}

// Waits for the visitor's first gesture, once, from the first time sound is asked for, where there is sound.
function listen(): void {
  if (!listening && globalThis.AudioContext) {
    listening = true
    GESTURES.forEach((type) => document.addEventListener(type, wake, true))
  }
}

// Plays a sound when it may, returning the handle that ends with it, or nothing when it may not play at all:
// while sound is off, where the browser has no Web Audio, or before the visitor's first gesture where the
// browser can tell. It starts at once when
// the context runs and any file is decoded; otherwise once both are, if that is within LATE_MS of real time,
// and is dropped after. Its rate, pause and play do nothing: sounds ignore time's control.
export function ready(start: Start, name?: string): Handle | undefined {
  if (!config().sound || !globalThis.AudioContext || navigator.userActivation?.hasBeenActive === false) return
  listen()
  const ac = context()
  master!.gain.value = feel().volume
  let node: AudioScheduledSourceNode | undefined
  let waiting = true
  let settle!: () => void
  // Ends the sound once, stopping it if it plays.
  const end = () => {
    waiting = false
    try {
      node?.stop()
    } catch {}
    settle()
  }
  const deadline = new Animation(new KeyframeEffect(null, null, LATE_MS))
  deadline.play()
  deadline.finished.then(() => waiting && !node && end(), noop)
  Promise.all([ac.state == 'running' || ac.resume(), name && load(name)])
    .then(([, buffer]) => {
      if (waiting) (node = start(ac, master!, buffer || undefined)).onended = end
    })
    .catch(end)
  return {
    finished: new Promise<void>((resolve) => (settle = resolve)),
    cancel: end,
    finish: end,
    pause: noop,
    play: noop,
    playbackRate: 1,
    solo: true,
  }
}
