// Puts the binder and the library on the window for the browser suite, with a probe fired juice that records
// each play and a stay attached juice that records attaching and detaching. Each test writes its own markup
// into the stage and then binds.
import { attach, config, define, use, type AttachApi } from '../../src/index.js'
import { bind, parse } from '../../src/dom/index.js'

interface Play {
  id: string
  note: string
  intensity: number
  event?: string
  hold: boolean
}

const PROBE_DURATION_MS = 10000

const plays: Play[] = []
const attached: { id: string; params: Record<string, unknown> }[] = []
const detached: string[] = []
const rejections: unknown[] = []
const apis = new Map<string, AttachApi>()

use(
  {
    name: 'probe',
    kind: 'fired',
    defaults: { note: '', duration: PROBE_DURATION_MS },
    args: ['note'],
    reduced: 'safe',
    // Records the play and runs a long opacity animation, so a hold can be seen filling and a release reversing.
    play(ctx, p) {
      const el = ctx.el as Element
      plays.push({ id: el.id, note: String(p.note), intensity: p.intensity as number, event: ctx.event?.type, hold: ctx.hold })
      return ctx.animate([{ opacity: '1' }, { opacity: '0.5' }])
    },
  },
  {
    name: 'stay',
    kind: 'attached',
    layer: 'intent',
    defaults: { radius: 80 },
    args: ['axis'],
    reduced: 'same',
    // Records the attach, marks the element and keeps the API for the test to emit through.
    attach(el, p, api) {
      attached.push({ id: el.id, params: p })
      apis.set(el.id, api)
      api.setState(el, 'stay', 'on')
      return () => void detached.push(el.id)
    },
  },
)

// Whether an element is holding a blend: an animation running forwards and filling forwards.
function held(id: string): boolean {
  const el = document.getElementById(id)!
  return el.getAnimations().some((animation) => animation.playbackRate > 0 && animation.effect?.getTiming().fill == 'forwards')
}

// Each play as "id:note", in order.
function notes(): string[] {
  return plays.map((play) => `${play.id}:${play.note}`)
}

// Resolves after the given number of animation frames, so observers and mutation records have been delivered.
function frames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))

const lib = { bind, parse, attach, config, define, plays, attached, detached, rejections, apis, held, notes, frames }

declare global {
  interface Window {
    juiceBinder: typeof lib
  }
}

window.juiceBinder = lib
document.body.dataset.ready = ''
