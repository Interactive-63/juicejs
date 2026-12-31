// attach(): puts an attached juice on an element and hands it Motion's functions. Its detach removes
// everything the juice was given or wrote through them, so the element is left as the author made it.
import { clock } from '../core/clock.js'
import { config } from '../core/config.js'
import { feel } from '../core/feel.js'
import { reduced } from '../core/reduced.js'
import { lookup, type AttachApi, type AttachedDef } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { pointer } from './pointer.js'
import { rect } from './rect.js'
import { spring } from './spring.js'
import { contribute } from './writer.js'

// The names of the juices each element has on, kept in development alone to notice one put on twice.
let worn: WeakMap<Element, Set<string>> | undefined

// Does nothing: the detach for a juice that did not attach.
const none = () => {}

// Runs fn, so a juice that throws is reported in development and never reaches the host page.
function guard(fn: () => void, name: string): void {
  try {
    fn()
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') warn(`The attached juice "${name}" threw, so it was stopped.`, error)
  }
}

// Attaches the juice registered under a name, with its defaults under the given parameters, and returns its
// detach, which works once. A name with no attached juice warns in development; a juice that does not attach
// under reduced motion is left off. Either way the detach does nothing.
export function attach(el: Element, name: string, params?: object): () => void {
  const def = lookup(name) as AttachedDef | undefined
  if (def?.kind != 'attached') {
    if (process.env.NODE_ENV !== 'production') warn(`No attached juice named "${name}" is registered.`)
    return none
  }
  if (def.reduced == 'off' && reduced()) return none
  if (process.env.NODE_ENV !== 'production') {
    const names = (worn ??= new WeakMap()).get(el) ?? new Set()
    if (names.has(name)) warn(`"${name}" is on this element already, so it now acts twice. Detach the first one before attaching it again.`, el)
    worn.set(el, names.add(name))
  }
  // Every spring and contribution handed out, and every element and property or attribute written.
  const made: { stop(): void }[] = []
  // Each element's written names, recorded once however often they are written: some juices write every frame.
  const written = new Map<Element, Set<string>>()
  const note = (target: Element, key: string) => written.set(target, (written.get(target) ?? new Set()).add(key))
  // Keeps what is handed out, to stop it on detach.
  const keep = <T extends { stop(): void }>(thing: T): T => (made.push(thing), thing)
  const api: AttachApi = {
    move: (target) => keep(contribute(target)),
    spring: (input) => keep(spring(input)),
    feel: (role) => feel()[role],
    // The shared pointer, read through; a subscription made here ends on detach.
    pointer: Object.assign(Object.create(pointer), {
      subscribe: (fn: () => void) => keep({ stop: pointer.subscribe(fn) }).stop,
    }),
    clock,
    rect,
    emit: (target, event, detail) =>
      target.dispatchEvent(new CustomEvent(`juice:${event}`, { bubbles: true, cancelable: true, detail })),
    setVar(target, key, value) {
      note(target, `--juice-${key}`)
      ;(target as HTMLElement).style?.setProperty(`--juice-${key}`, String(value))
    },
    // A state that ends is forgotten, so an element whose states have all ended is not kept until detach.
    setState(target, key, value) {
      const attribute = `data-${config().prefix}-${key}`
      if (value === false) {
        target.removeAttribute(attribute)
        const keys = written.get(target)
        if (keys?.delete(attribute) && !keys.size) written.delete(target)
      } else {
        note(target, attribute)
        target.setAttribute(attribute, value ?? '')
      }
    },
  }
  let off: (() => void) | void
  let attached = true
  guard(() => (off = def.attach(el, { ...def.defaults, ...params }, api)), name)
  return () => {
    if (!attached) return
    attached = false
    if (process.env.NODE_ENV !== 'production') worn?.get(el)?.delete(name)
    guard(() => off?.(), name)
    made.forEach((thing) => thing.stop())
    written.forEach((keys, target) =>
      keys.forEach((key) => {
        const style = (target as HTMLElement).style
        if (key[0] != '-') target.removeAttribute(key)
        else if (style) {
          style.removeProperty(key)
          // Reading the attribute first brings it up to date, as the writer does before removing it.
          if (!target.getAttribute('style')) target.removeAttribute('style')
        }
      }),
    )
  }
}
