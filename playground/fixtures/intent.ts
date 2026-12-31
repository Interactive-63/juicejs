// Puts the Intent juices, the binder and the library on the window for the browser suite, with a probe fired
// juice that records each play and a log of every event the juices emit. Each test writes its own markup into
// the stage and then binds.
import { attach, config, use } from '../../src/index.js'
import { bind } from '../../src/dom/index.js'
import { transform } from '../../src/feedback/index.js'
import { drag, edge, magnetic, near, press, tilt } from '../../src/intent/index.js'

const PROBE_DURATION_MS = 10000
const EMITTED = ['press', 'release', 'dragstart', 'dragend', 'snap']

const plays: { id: string; note: string; hold: boolean; event?: string }[] = []
const events: string[] = []
const rejections: unknown[] = []

use(...transform, press, drag, edge, near, magnetic, tilt, {
  name: 'probe',
  kind: 'fired',
  defaults: { note: '', duration: PROBE_DURATION_MS },
  args: ['note'],
  reduced: 'safe',
  // Records the play and runs a long opacity animation, so a hold can be seen filling.
  play(ctx, p) {
    const el = ctx.el as Element
    plays.push({ id: el.id, note: String(p.note), hold: ctx.hold, event: ctx.event?.type })
    return ctx.animate([{ opacity: '1' }, { opacity: '0.5' }])
  },
})

// Every juice event as "id:name", with ":at" when it names a point; clicks are logged the same way.
for (const name of EMITTED) {
  addEventListener(
    `juice:${name}`,
    (event) => {
      const at = ((event as CustomEvent).detail as { at?: string } | null)?.at
      events.push(`${(event.target as Element).id}:${name}${at == null ? '' : `:${at}`}`)
    },
    true,
  )
}
addEventListener('click', (event) => events.push(`${(event.target as Element).id}:click`))

// Whether an element is holding a blend: an animation running forwards and filling forwards.
function held(id: string): boolean {
  const el = document.getElementById(id)!
  return el.getAnimations().some((animation) => animation.playbackRate > 0 && animation.effect?.getTiming().fill == 'forwards')
}

// Resolves after the given number of animation frames.
function frames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}

// An element's inline value for a property, or '' when none.
function inline(id: string, property: string): string {
  return (document.getElementById(id) as HTMLElement).style.getPropertyValue(property)
}

addEventListener('unhandledrejection', (event) => rejections.push(String(event.reason)))

const lib = { bind, attach, config, plays, events, rejections, held, frames, inline }

declare global {
  interface Window {
    juiceIntent: typeof lib
  }
}

window.juiceIntent = lib
document.body.dataset.ready = ''
