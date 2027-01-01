// The binder: turns juice attributes under a root into juices. "Whens" are heard through one listener per
// event type on the root; viewport "whens", events and attached juices are found by scanning the root and
// watching it change.
import { config } from '../core/config.js'
import { defs, lookup, type AttachedDef, type Blend, type Overrides } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { attributeBlends, blend } from '../feedback/blend.js'
import { attach } from '../motion/attach.js'
import { parseArgs } from './parse.js'

/** The "whens" the binder owns. An attached juice may take one of these names only if it is itself a "when". */
export const WHENS = ['click', 'hover', 'focus', 'inview', 'enter', 'leave', 'load', 'invalid', 'submit', 'change', 'input']
const FORM_WHENS = ['invalid', 'submit', 'change', 'input']
const POINTERS = ['mouse', 'pen']
const DISABLED = ':disabled,[aria-disabled="true"]'
// An element taller than the screen is asked about at shares below its threshold too, each this much of the last. The
// smallest is right for one about 500 screens tall.
const SHARE_STEP = 0.9
const SHARE_STEPS = 60

const roots = new Map<Node, () => void>()

// Does nothing: the unbind for a root that was not bound.
const none = () => {}

// The blend for an attribute value. Exported for the unit tests; @interactive-63/juicejs/dom does not re-export it.
export function blendOf(value: string): Blend {
  let found = attributeBlends.get(value)
  if (!found) attributeBlends.set(value, (found = blend(value)))
  return found
}

// Binds juice attributes under a root, the document by default, and returns the unbind. Binding a root again
// returns its unbind; a root inside a bound root, or around one, is left alone with a development warning.
export function bind(root: Document | Element = document): () => void {
  const found = roots.get(root)
  if (found) return found
  for (const other of roots.keys()) {
    if (other.contains(root) || root.contains(other)) {
      if (process.env.NODE_ENV !== 'production') warn('A root inside or around a bound root is not bound again.', root)
      return none
    }
  }

  const prefix = config().prefix
  const short = `${prefix}-`
  const long = `data-${prefix}-`
  const seen = `${long}seen`
  const undo: (() => void)[] = []
  const heard = new Set<string>()
  // Elements holding a blend, by "when", with the sources (pointer, focus) holding it.
  const holding = new Map<Element, Map<string, [Blend, Set<string>]>>()
  // Attached juices by element and name, with the value each was attached from.
  const attached = new Map<Element, Map<string, [string, () => void]>>()
  const observers = new Map<number, IntersectionObserver>()
  const watching = new WeakMap<Element, IntersectionObserver>()
  const inside = new WeakSet<Element>()
  const loaded = new WeakSet<Element>()
  // The invalid event held back on each field being typed in.
  const deferred = new WeakMap<Element, Event>()

  // The value of a juice attribute, the short form first.
  const read = (el: Element, name: string) => el.getAttribute(short + name) ?? el.getAttribute(long + name)
  // A selector for either form of an attribute.
  const either = (name: string) => `[${short}${name}],[${long}${name}]`
  // Whether an attribute name is a juice's, in either form.
  const juiced = (name: string) => name.startsWith(short) || name.startsWith(long)
  const isOff = (el: Element) => !!el.closest(either('off'))
  // Whether an element carries an inview it has not had yet.
  const unseen = (el: Element) => read(el, 'inview') != null && !el.hasAttribute(seen)
  // Whether an element carries a viewport "when" that may still play.
  const viewed = (el: Element) => unseen(el) || read(el, 'enter') != null || read(el, 'leave') != null
  // Whether an element gives no click or hover: switched off, disabled or inert.
  const blocked = (el: Element) => isOff(el) || el.matches(DISABLED) || !!el.closest('[inert]')

  // Listens on a target in the capture phase until unbind.
  function on(target: EventTarget, type: string, fn: (event: any) => void): void {
    target.addEventListener(type, fn, true)
    undo.push(() => target.removeEventListener(type, fn, true))
  }

  // The event and the intensity from the nearest juice-intensity, for playing on an element.
  function overrides(el: Element, event?: Event): Overrides {
    const near = el.closest(either('intensity'))
    const intensity = near ? parseFloat(read(near, 'intensity')!) : NaN
    return isNaN(intensity) ? { event } : { event, intensity }
  }

  // Plays the blend an element carries for a "when", if it carries one and is not switched off.
  function play(el: Element, when: string, event?: Event): void {
    const value = read(el, when)
    if (value != null && !isOff(el)) blendOf(value).play(el, overrides(el, event))
  }

  // Every element from a node up to the root that carries the "when".
  function path(node: EventTarget | null, when: string): Element[] {
    const out: Element[] = []
    let el = (node as Node | null)?.nodeType == 1 && root.contains(node as Node) ? (node as Element) : null
    for (; el; el = el == root ? null : el.parentElement) if (read(el, when) != null) out.push(el)
    return out
  }

  // Holds an element's blend for a "when" while any source holds it. When the last lets go, the blend is
  // released and the "-end" blend plays.
  function hold(el: Element, when: string, source: string, down: boolean, event?: Event): void {
    const whens = holding.get(el) ?? new Map<string, [Blend, Set<string>]>()
    const entry = whens.get(when)
    if (down) {
      const value = read(el, when)
      if (entry) entry[1].add(source)
      else if (value != null && !isOff(el)) {
        const held = blendOf(value)
        holding.set(el, whens.set(when, [held, new Set([source])]))
        held.hold(el, overrides(el, event))
      }
    } else if (entry?.[1].delete(source) && !entry[1].size) {
      whens.delete(when)
      if (!whens.size) holding.delete(el)
      entry[0].release(el)
      play(el, `${when}-end`, event)
    }
  }

  // Releases the blends an element holds: all of them, or those whose attribute it no longer carries.
  function free(el: Element, all?: boolean): void {
    const whens = holding.get(el)
    whens?.forEach(([held], when) => {
      if (all || read(el, when) == null) {
        whens.delete(when)
        held.release(el)
      }
    })
    if (!whens?.size) holding.delete(el)
  }

  // Plays the viewport "whens" for elements that crossed their threshold: a share of the element, or of the screen
  // when the element is taller, which could otherwise never show enough of itself. That share falls between two of
  // the observer's steps, so it is met a step early and never missed. An element starts outside, so its first
  // report out of view is no crossing. inview plays once; under juice-off it only marks the element seen.
  function crossed(entries: IntersectionObserverEntry[], threshold: number): void {
    for (const { target: el, isIntersecting, intersectionRatio, boundingClientRect: box } of entries) {
      const most = box.height > innerHeight ? (SHARE_STEP * innerHeight) / box.height : 1
      const into = isIntersecting && intersectionRatio >= threshold * most
      if (into == inside.has(el)) continue
      if (into) {
        inside.add(el)
        if (unseen(el)) {
          el.setAttribute(seen, '')
          play(el, 'inview')
        }
        play(el, 'enter')
      } else {
        inside.delete(el)
        play(el, 'leave')
      }
      if (!viewed(el)) unwatch(el)
    }
  }

  // Watches an element against its threshold, with one observer per threshold in use. An observer takes only a
  // share from 0 to 1, so anything else is left at the configured one.
  function watch(el: Element): void {
    const given = read(el, 'threshold')
    let threshold = +(given || NaN)
    if (!(threshold >= 0 && threshold <= 1)) {
      if (process.env.NODE_ENV !== 'production' && given != null) warn(`juice-threshold is a share from 0 to 1, so "${given}" is ignored.`, el)
      threshold = config().inviewThreshold
    }
    let observer = observers.get(threshold)
    if (!observer) {
      const steps = [...Array(SHARE_STEPS)].map((_, i) => threshold * SHARE_STEP ** i)
      observers.set(threshold, (observer = new IntersectionObserver((entries) => crossed(entries, threshold), { threshold: steps })))
    }
    observer.observe(el)
    watching.set(el, observer)
  }

  // Stops watching an element.
  function unwatch(el: Element): void {
    watching.get(el)?.unobserve(el)
    watching.delete(el)
    inside.delete(el)
  }

  // Listens for an event and its juice: form. One dispatched on the document or the window plays on every
  // element under the root that names it; one on an element plays on it and every ancestor that names it.
  function listen(name: string): void {
    if (heard.has(name)) return
    heard.add(name)
    const when = `on-${name}`
    const fn = (event: Event) => {
      const target = event.target as Node
      const els =
        target.nodeType == 1 ? path(target, when) : target.nodeType == 9 || !target.nodeType ? [...root.querySelectorAll(either(CSS.escape(when)))] : []
      for (const el of els) play(el, when, event)
    }
    on(window, name, fn)
    on(window, `juice:${name}`, fn)
  }

  // Brings an element in line with its attributes: load plays the first time, the viewport "whens" are
  // watched, events are listened for, and attached juices are attached, attached again with new arguments or
  // detached. A blend held by an attribute it has lost is released. juice-off leaves nothing attached or held.
  function refresh(el: Element): void {
    // Most of a page carries no juice and holds none, so it is left before any lookup that climbs the tree.
    if (!el.isConnected || (!attached.has(el) && !holding.has(el) && !el.getAttributeNames().some(juiced))) return
    const off = isOff(el)
    free(el, off)
    if (!loaded.has(el) && read(el, 'load') != null) {
      loaded.add(el)
      play(el, 'load')
    }
    if (viewed(el) && !watching.has(el)) watch(el)
    const wanted = new Map<string, string>()
    for (const { name } of el.attributes) {
      const key = name.startsWith(short) ? name.slice(short.length) : name.startsWith(long) ? name.slice(long.length) : null
      if (key == null) continue
      if (key.startsWith('on-')) listen(key.slice(3))
      else if (lookup(key)?.kind == 'attached') {
        // A juice that is also a "when" holds its blend in its attribute, read at each firing, and a juice whose
        // value is its state watches it itself, so either attaches with no arguments and a new value does not
        // attach it again.
        const def = lookup(key) as AttachedDef
        if (!off) wanted.set(key, def.when || def.state ? '' : read(el, key)!)
      } else if ((key == 'press' || key == 'hold') && process.env.NODE_ENV !== 'production') {
        warn(`${name} needs the Intent juice "${key}", which is not registered.`)
      }
    }
    const mine = attached.get(el) ?? new Map<string, [string, () => void]>()
    for (const [key, [value, detach]] of mine) {
      if (wanted.get(key) !== value) {
        detach()
        mine.delete(key)
      }
    }
    for (const [key, value] of wanted) {
      const params = mine.has(key) ? undefined : parseArgs(value, lookup(key)!)
      if (params) mine.set(key, [value, attach(el, key, params)])
    }
    if (mine.size) attached.set(el, mine)
    else attached.delete(el)
  }

  // Lets an element go: its holds released, its attached juices detached, no longer watched.
  function drop(el: Element): void {
    free(el, true)
    attached.get(el)?.forEach(([, detach]) => detach())
    attached.delete(el)
    unwatch(el)
  }

  // Calls fn on an element and every element inside it.
  function each(node: Node, fn: (el: Element) => void): void {
    if (node.nodeType == 1) [node as Element, ...(node as Element).querySelectorAll('*')].forEach(fn)
  }

  const top = root.nodeType == 9 ? (root as Document).documentElement : root
  on(root, 'click', (event: MouseEvent) => {
    for (const el of path(event.target, 'click')) if (!blocked(el)) play(el, 'click', event)
  })
  // Plays a form "when" on the field and every ancestor that carries it.
  const form = (target: EventTarget | null, type: string, event: Event) => {
    for (const el of path(target, type)) play(el, type, event)
  }
  for (const type of FORM_WHENS) {
    on(root, type, (event: Event) => {
      const field = event.target as Element
      // A field quiet marks as being typed in has its invalid held back until the pause.
      if (type == 'invalid' && field.hasAttribute?.(`${long}typing`)) deferred.set(field, event)
      else form(field, type, event)
    })
  }
  // At the pause quiet gives its verdict: a held-back invalid plays if the field is still invalid.
  on(root, 'juice:quiet', (event: CustomEvent<{ valid: boolean }>) => {
    const field = event.target as Element
    const cause = deferred.get(field)
    deferred.delete(field)
    if (cause && !event.detail?.valid) form(field, 'invalid', cause)
  })
  on(root, 'pointerover', (event: PointerEvent) => {
    if (!POINTERS.includes(event.pointerType)) return
    for (const el of path(event.target, 'hover')) {
      if (!el.contains(event.relatedTarget as Node | null) && !blocked(el)) hold(el, 'hover', 'pointer', true, event)
    }
  })
  on(root, 'pointerout', (event: PointerEvent) => {
    for (const el of path(event.target, 'hover')) {
      if (!el.contains(event.relatedTarget as Node | null)) hold(el, 'hover', 'pointer', false, event)
    }
  })
  on(root, 'focusin', (event: FocusEvent) => {
    const el = event.target as Element
    if (el.nodeType != 1 || !el.matches(':focus-visible')) return
    hold(el, 'focus', 'focus', true, event)
    if (config().hoverOnFocus && !blocked(el)) hold(el, 'hover', 'focus', true, event)
  })
  on(root, 'focusout', (event: FocusEvent) => {
    const el = event.target as Element
    hold(el, 'focus', 'focus', false, event)
    hold(el, 'hover', 'focus', false, event)
  })
  // The attached juices that are also "whens" (press, hold) only emit. On the element that emitted, a hold
  // kind holds its attribute's blend from juice:<name> until juice:release; a play kind plays it on juice:<name>.
  // The event that caused it, carried in the detail, is the one passed on.
  for (const def of defs.values()) {
    if (def.kind != 'attached' || !def.when) continue
    const { name, when } = def
    // Runs fn on the element an event was emitted on, with the event that caused it.
    const heard = (fn: (el: Element, cause: Event) => void) => (event: CustomEvent) => {
      const el = event.target as Element
      if (el.nodeType == 1) fn(el, (event.detail as { event?: Event } | null)?.event ?? event)
    }
    on(
      root,
      `juice:${name}`,
      heard((el, cause) => (when == 'hold' ? hold(el, name, name, true, cause) : play(el, name, cause))),
    )
    if (when == 'hold') on(root, 'juice:release', heard((el, cause) => hold(el, name, name, false, cause)))
  }

  const changes = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type == 'attributes') {
        const name = record.attributeName!
        if (!juiced(name)) continue
        if (name == `${short}off` || name == `${long}off`) each(record.target, refresh)
        else refresh(record.target as Element)
      } else {
        record.removedNodes.forEach((node) => node.isConnected || each(node, drop))
        record.addedNodes.forEach((node) => each(node, refresh))
      }
    }
  })
  // Every attribute is watched, as an event's name can be anything and a filter has to name each one.
  changes.observe(root, { childList: true, subtree: true, attributes: true })

  let live = true
  // Stops listening and watching, and lets every element go.
  const unbind = () => {
    if (!live) return
    live = false
    roots.delete(root)
    changes.disconnect()
    undo.forEach((fn) => fn())
    observers.forEach((observer) => observer.disconnect())
    new Set([...holding.keys(), ...attached.keys()]).forEach(drop)
  }
  roots.set(root, unbind)
  each(top, refresh)
  return unbind
}
