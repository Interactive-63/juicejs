// Puts the library with the transform juices and the audio, haptics, particle and text groups on the window,
// with a tone served from memory, counts of every audio context made and every source and oscillator started,
// the live particles, and helpers that make boxes and wait on frames.
import { blend, clock, config, define, feel, play, preload, sounds, time, use } from '../../src/index.js'
import { audio, haptics, particles as particleJuices, text, transform } from '../../src/feedback/index.js'
import { particles } from '../../src/feedback/juices/particles/emit.js'
import { toneBytes, toneUrl } from '../tone.js'

const stage = document.querySelector<HTMLElement>('#stage')!
const counts = { contexts: 0, starts: 0, presses: 0 }

// Every audio context the library makes is counted, and every source or oscillator it starts (a buffer source
// has a start of its own), where the engine has Web Audio.
const hasAudio = !!window.AudioContext
if (hasAudio) {
  window.AudioContext = new Proxy(window.AudioContext, {
    construct(target, args: []) {
      counts.contexts++
      return Reflect.construct(target, args)
    },
  })
  for (const kind of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const start = kind.prototype.start as (...args: number[]) => void
    kind.prototype.start = function (...args: number[]) {
      counts.starts++
      return start.apply(this, args)
    }
  }
}

document.querySelector('#press')!.addEventListener('click', () => counts.presses++)

// A fresh box on the stage carrying the given classes.
function makeBox(classes = ''): HTMLElement {
  const el = document.createElement('div')
  el.className = `box ${classes}`
  el.textContent = 'Box'
  stage.append(el)
  return el
}

// Resolves after the given number of animation frames.
function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// Resolves once the predicate holds, checking each frame, or after the given number of frames.
async function until(predicate: () => boolean, limit = 240): Promise<boolean> {
  for (let i = 0; i < limit && !predicate(); i++) await frames(1)
  return predicate()
}

// Pauses each animation at the given time, so the state there can be read.
function seek(animations: Animation[], ms: number): void {
  for (const animation of animations) {
    animation.pause()
    animation.currentTime = ms
  }
}

const tone = toneUrl()
sounds({ tone })
use(...transform, ...audio, ...haptics, ...particleJuices, ...text)

// With ?early in the address, sound is turned on and a blip and a sound play as the page loads, before any
// gesture (a script the test runs counts as one in some engines), and what that made is kept for the test.
let early: { tells: boolean; active?: boolean; contexts: number; starts: number } | undefined
if (new URLSearchParams(location.search).has('early')) {
  config({ sound: true })
  early = { tells: 'userActivation' in navigator, active: navigator.userActivation?.hasBeenActive, contexts: 0, starts: 0 }
  play([{ type: 'blip' }, { type: 'sound', src: 'tone' }], document.querySelector('#press')!)
  early.contexts = counts.contexts
  await frames(10)
  early.starts = counts.starts
}

const lib = {
  blend,
  clock,
  config,
  define,
  feel,
  play,
  preload,
  sounds,
  time,
  counts,
  early,
  hasAudio,
  particles,
  tone,
  toneBytes,
  makeBox,
  frames,
  until,
  seek,
}

declare global {
  interface Window {
    juiceMore: typeof lib
  }
}

window.juiceMore = lib
document.body.dataset.ready = ''
