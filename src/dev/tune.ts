// tune(): the development tuning panel. It lists the feel roles and the named blends of the page it is opened on,
// changes them as they are moved, plays each blend on a sample, and writes what changed as setup code.
import { clock } from '../core/clock.js'
import { config } from '../core/config.js'
import { feel, type Feel } from '../core/feel.js'
import { reduced } from '../core/reduced.js'
import { lookup, type BlendOptions, type FiredDef, type JuiceSpec, type Mover } from '../core/registry.js'
import type { SpringSpec } from '../core/spring-input.js'
import { warn } from '../core/warn.js'
import { blend, define, defined, definedNames } from '../feedback/blend.js'
import { SHARED as SHARED_DEFAULTS } from '../feedback/params.js'
import { move } from '../motion/index.js'
import { library } from './library.js'
import { SHARED } from './names.js'
import { report } from './report.js'
import { setupCode, type Changes } from './tune-code.js'
import { FEEL_GROUPS, FEEL_READS, feelControl, feelRange, roundTo, settingControl, widen, type Control, type Range, type SpringPart } from './tune-controls.js'
import { STYLE } from './tune-style.js'

/** One named blend as the panel holds it: the juices and the options it was defined with. */
interface BlendState {
  spec: JuiceSpec[]
  options: BlendOptions
}

/** Everything one open panel owns. */
interface Panel {
  host: HTMLElement
  root: ShadowRoot
  /** Removes each listener and pending wait the panel added. */
  undo: (() => void)[]
  /** Ends each movement and sample the panel started. */
  stops: (() => void)[]
  /** The feel set and the blends as they were when the panel opened. */
  openingFeel: Feel
  openingBlends: Map<string, BlendState>
  blends: Map<string, BlendState>
  /** The row of blend chips, and the slot the chosen blend's card sits in. */
  chips: HTMLElement
  card: HTMLElement
  /** The blend whose card is showing. */
  chosen?: string
  /** Each spring role's pad, with the parts that show its value. */
  pads: Map<string, PadView>
  /** Keeps each droplet where its spring puts it when its pad changes size. */
  watcher: ResizeObserver
  /** The elements whose movement is already registered to end when the panel closes. */
  moving: WeakSet<Element>
  /** Which play of each sample is the latest, so an older run's rest does not put it back. */
  plays: WeakMap<HTMLElement, number>
  close: () => void
  setStatus(text: string): void
  refreshCode(): void
}

/** One spring pad: its droplet and the boxes and line that show the same spring. */
interface PadView {
  pad: HTMLElement
  drop: HTMLElement
  response: HTMLInputElement
  bounce: HTMLInputElement
  line: HTMLElement
}

type Commit = (value: unknown) => void

// The attribute the host element carries. It does not start with the juice prefix, so the checker and the binder pass it by.
const HOST_ATTRIBUTE = 'data-tune-panel'
// How long a sample rests after its run has finished before it is put back, ms on the library's clock.
const SAMPLE_REST_MS = 600
// A press squashes a droplet wide and flat on this spring and scale, and it springs back on the next, as the brand's do.
const SQUASH_SCALE = { scaleX: 1.09, scaleY: 0.84 }
const SQUASH_SPRING = { response: 120, bounce: 0 }
const RESTORE_SCALE = { scaleX: 1, scaleY: 1 }
const RESTORE_SPRING = { response: 380, bounce: 0.45 }
// What each arrow key does to a spring on its pad: [response ms, bounce].
const PAD_KEYS: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, 0.03], ArrowDown: [0, -0.03] }
const BOUNCE_STEP = 0.01
const SVG_NS = 'http://www.w3.org/2000/svg'
const PLAY_ICON = 'M8 5v14l11-7z'
const COLLAPSE_ICON = 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z'
// The groups of tumblers, under their headings. The character roles and the dial share one.
const TUMBLER_GROUPS: [string, string[]][] = [
  ['Times', ['quick', 'slide', 'arrive', 'stagger']],
  ['Intent', ['coast', 'give', 'grace', 'patience']],
  ['Character and the dial', ['lean', 'volume', 'pitch', 'intensity']],
]
const TIME_STEP_MS = 10
// The settings every juice shows under Timing.
const TIMING = ['delay', 'duration', 'repeat', 'repeatDelay']
// A choice's first entry: a time given in milliseconds.
const MILLISECONDS = 'ms'
const NO_BLENDS = 'No blend has been defined on this page yet.'
const CLIPBOARD_REFUSED = 'Your browser would not copy from this address, so the code is selected: press Ctrl+C to copy it.'

let live: Panel | undefined

// Does nothing: the close for a panel that could not open.
const none = () => {}

// A value as text for a setting that cannot be edited.
function show(value: unknown): string {
  if (typeof value == 'function') return 'a function'
  if (value && typeof value == 'object') {
    try {
      return JSON.stringify(value) ?? String(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

// Whether a value is an object with no class of its own.
const isPlain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value == 'object' && (Object.getPrototypeOf(value) == Object.prototype || Object.getPrototypeOf(value) == null)

// A deep copy of the data in a value: arrays and plain objects are copied, anything else is kept.
function copy<T>(value: T): T {
  if (Array.isArray(value)) return value.map(copy) as T
  if (isPlain(value)) return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, copy(part)])) as T
  return value
}

// A copy of the blends the panel holds, each with its own juices and options.
const copyBlends = (blends: Map<string, BlendState>) => new Map([...blends].map(([name, state]) => [name, copy(state)] as const))

// Whether two values hold the same data.
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length == b.length && a.every((part, i) => same(part, b[i]))
  if (isPlain(a) && isPlain(b)) {
    const keys = Object.keys(a)
    return keys.length == Object.keys(b).length && keys.every((key) => same(a[key], b[key]))
  }
  return false
}

// An element with its properties, attributes and children. A property the element has is set on it, any other is an
// attribute, and an undefined one is left off. Keys are applied in order, so a range's bounds come before its value.
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue
    if (key == 'class') node.className = String(value)
    else if (key in node) (node as unknown as Record<string, unknown>)[key] = value
    else node.setAttribute(key, String(value))
  }
  node.append(...children)
  return node
}

// A function that cannot throw: whatever goes wrong inside it is a development warning, never an error on the page,
// and never an unhandled rejection when it is a promise callback.
function guard<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
  // Runs the function, keeping a failure from going further.
  return (...args) => {
    try {
      fn(...args)
    } catch (error) {
      warn('The tuning panel hit a problem.', error)
    }
  }
}

// Listens on a target until the panel closes, through the guard.
function listen(target: EventTarget, type: string, fn: (event: any) => void): void {
  const guarded = guard(fn)
  target.addEventListener(type, guarded)
  live!.undo.push(() => target.removeEventListener(type, guarded))
}

// Whether the page uses the one-script file, which puts its functions on window.juice.
const usesScript = () => typeof (window as unknown as { juice?: { define?: unknown } }).juice?.define == 'function'

// The roles and blends that differ from how they were when the panel opened.
function changes(): Changes {
  const panel = live!
  const now = feel() as unknown as Record<string, unknown>
  const opening = panel.openingFeel as unknown as Record<string, unknown>
  const roles: Record<string, unknown> = {}
  for (const role of Object.keys(opening)) if (!same(now[role], opening[role])) roles[role] = copy(now[role])
  const blends = [...panel.blends]
    .filter(([name, state]) => !same(state, panel.openingBlends.get(name)))
    .map(([name, state]) => ({ name, spec: copy(state.spec), options: copy(state.options) }))
  return { feel: roles as Partial<Feel>, blends }
}

// Keeps a slider's filled part in step with its value.
function paint(slider: HTMLInputElement): void {
  const share = ((Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100
  slider.style.setProperty('--p', `${Number.isFinite(share) ? share : 0}%`)
}

// Links a slider and a number box: each moves the other and `commit` hears the number. A typed number inside the
// slider's range is applied as it is typed. One outside it waits until the box is left, so the half-typed numbers on the
// way to it (a 9 on the way to 900) never reach the page, and then widens the slider to hold it. `after` runs on every
// change.
function bindNumber(slider: HTMLInputElement, entry: HTMLInputElement, commit: (value: number) => void, after: () => void): void {
  listen(slider, 'input', () => {
    entry.value = slider.value
    commit(Number(slider.value))
    after()
  })
  // Applies the number in the box, if it is one and it is time to.
  const typed = (final: boolean) => {
    const next = entry.valueAsNumber
    if (!Number.isFinite(next)) return
    const outside = next < Number(slider.min) || next > Number(slider.max)
    if (outside && !final) return
    slider.min = String(Math.min(Number(slider.min), next))
    slider.max = String(Math.max(Number(slider.max), next))
    slider.value = String(next)
    commit(next)
    after()
  }
  listen(entry, 'input', () => typed(false))
  listen(entry, 'change', () => typed(true))
}

// A number box and, for the settings that have a range, a slider beside it. Typing past the slider's end widens it.
// A time may be named as a role of the feel set, and a repeat may be forever.
function rangeField(box: HTMLElement, control: Extract<Control, { min: number }>, value: unknown, label: string, commit: Commit): void {
  const role = typeof value == 'string' ? value : undefined
  const forever = value === Infinity
  const number = typeof value == 'number' && Number.isFinite(value) ? value : control.min
  const start = widen(control, number)
  const slider = h('input', { type: 'range', min: start.min, max: start.max, step: control.step, value: String(number), 'aria-label': label })
  const entry = h('input', { type: 'number', step: control.step, value: role || forever ? '' : String(number), 'aria-label': `${label}, number` })
  // Greys the slider and number box while the value is a role's name or forever.
  const lock = (locked: boolean) => (slider.disabled = entry.disabled = locked)
  lock(!!role || forever)
  paint(slider)
  bindNumber(slider, entry, commit, () => paint(slider))
  box.append(slider, entry)

  if (control.kind == 'time' && control.roles) {
    const choice = h('select', { 'aria-label': `${label}, unit` }, ...[MILLISECONDS, ...control.roles].map((name) => h('option', { value: name }, name)))
    choice.value = role ?? MILLISECONDS
    // The role last chosen, so switching to milliseconds starts from what that role is now.
    let chosen = role
    listen(choice, 'change', () => {
      const named = choice.value != MILLISECONDS
      lock(named)
      if (named) {
        chosen = choice.value
        commit(choice.value)
        return
      }
      const current = chosen && (feel() as unknown as Record<string, unknown>)[chosen]
      const start = typeof current == 'number' ? current : Number(slider.value)
      slider.min = String(Math.min(Number(slider.min), start))
      slider.max = String(Math.max(Number(slider.max), start))
      slider.value = String(start)
      entry.value = String(start)
      paint(slider)
      commit(start)
    })
    box.append(choice)
  }
  if (control.kind == 'repeat') {
    const every = h('input', { type: 'checkbox', checked: forever })
    listen(every, 'change', () => {
      lock(every.checked)
      if (every.checked) commit(Infinity)
      else {
        entry.value = slider.value
        paint(slider)
        commit(Number(slider.value))
      }
    })
    box.append(h('label', {}, every, ' Forever'))
  }
}

// The control a setting is tuned with, drawn for its value. `commit` hears each change; undefined means the setting
// was cleared.
function field(control: Control, value: unknown, label: string, commit: Commit, placeholder?: string): HTMLElement {
  const box = h('div', { class: 'field' })
  if (control.kind == 'fixed') box.append(h('code', {}, show(value)))
  else if (control.kind == 'switch') {
    const input = h('input', { type: 'checkbox', checked: value === true, 'aria-label': label })
    listen(input, 'change', () => commit(input.checked))
    box.append(input)
  } else if (control.kind == 'text') {
    const input = h('input', { type: 'text', value: value === undefined ? '' : String(value), placeholder, 'aria-label': label })
    // A word is applied once the box is left, so a half-typed ease or note is never read.
    listen(input, 'change', () => commit(input.value == '' ? undefined : input.value))
    box.append(input)
  } else if (control.kind == 'number') {
    const input = h('input', { type: 'number', step: control.step, value: value === undefined ? '' : String(value), placeholder, 'aria-label': label })
    listen(input, 'input', () => commit(Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : undefined))
    box.append(input)
  } else if (control.kind == 'pair') {
    const [low, high] = value as [number, number]
    const inputs = [low, high].map((part, i) => h('input', { type: 'number', step: control.step, value: String(part), 'aria-label': `${label}, ${i ? 'high' : 'low'}` }))
    for (const input of inputs) {
      listen(input, 'input', () => {
        const [a, b] = inputs.map((each) => each.valueAsNumber)
        if (Number.isFinite(a) && Number.isFinite(b)) commit([a, b])
      })
    }
    box.append(...inputs)
  } else rangeField(box, control, value, label, commit)
  return box
}

// A label and a control on one row.
const row = (name: string, control: HTMLElement) => h('div', { class: 'setting' }, h('span', {}, name), control)

// A droplet-shaped inline icon.
function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const shape = document.createElementNS(SVG_NS, 'path')
  shape.setAttribute('d', path)
  shape.setAttribute('fill', 'currentColor')
  svg.append(shape)
  return svg
}

// The panel's movement of an element, which ends when the panel closes.
function mover(el: Element): Mover {
  const panel = live!
  const own = move(el)
  if (!panel.moving.has(el)) {
    panel.moving.add(el)
    panel.stops.push(() => own.stop())
  }
  return own
}

// Makes a droplet button squash wide and flat under a press, and spring back when it lets go. Under reduced motion it
// does not move.
function squashing(button: HTMLElement): void {
  let pressed = false
  // Squashes the button, unless motion is reduced.
  const down = () => {
    if (pressed || reduced()) return
    pressed = true
    mover(button).to(SQUASH_SCALE, { spring: SQUASH_SPRING })
  }
  // Lets it spring back, if it was squashed.
  const up = () => {
    if (!pressed) return
    pressed = false
    mover(button).to(RESTORE_SCALE, { spring: RESTORE_SPRING })
  }
  listen(button, 'pointerdown', down)
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) listen(button, type, up)
  listen(button, 'keydown', (event: KeyboardEvent) => (event.key == ' ' || event.key == 'Enter') && !event.repeat && down())
}

// A droplet button: its label and the juice that rises in it on hover. `kind` adds the colour (o orange, y yoghurt) and
// size (sm, icon) classes.
function droplet(kind: string, label: (Node | string)[], props: Record<string, unknown> = {}): HTMLButtonElement {
  const button = h('button', { type: 'button', class: `btn ${kind}`.trim(), ...props }, h('span', { class: 'rise', 'aria-hidden': 'true' }), ...label)
  squashing(button)
  return button
}

// What a spring will do, as a sentence.
function sentence(spring: SpringSpec): string {
  const { settle, overshoot } = report(spring)
  return `Settles in ${settle} ms${overshoot ? `, goes ${Math.round(overshoot * 100)}% past its target` : ', never goes past its target'}.`
}

// A number held inside a range.
const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value))

// A pad's label: the role, its values and how to change them.
const padLabel = (role: string, spring: SpringSpec) =>
  `${role} spring, response ${spring.response} ms, bounce ${spring.bounce}. Click a point to set it, or use the arrow keys.`

// Puts a pad's droplet where its spring is, response across and bounce up. `travel` sends it there on that spring; otherwise,
// and under reduced motion, it is set in place. A pad that is not on screen is left until it is.
function placeDrop(view: PadView, spring: SpringSpec, travel: boolean): void {
  const room = { x: view.pad.clientWidth - view.drop.offsetWidth, y: view.pad.clientHeight - view.drop.offsetHeight }
  if (room.x <= 0 || room.y <= 0) return
  const across = feelRange('press', 'response')!
  const up = feelRange('press', 'bounce')!
  const at = {
    x: ((spring.response - across.min) / (across.max - across.min)) * room.x,
    y: (1 - clamp(spring.bounce, { min: 0, max: up.max }) / up.max) * room.y,
  }
  const droplet = mover(view.drop)
  if (travel && !reduced()) droplet.to(at, { spring })
  else droplet.set(at)
}

// One spring role as a pad: a click puts its droplet at a point and sets the role to it, arrow keys nudge it, and two
// number boxes take exact values. Under it, what the spring does.
function padRow(role: string): HTMLElement {
  const panel = live!
  const roles = () => feel() as unknown as Record<string, SpringSpec>
  const spring = roles()[role]!
  const across = feelRange(role, 'response')!
  const up = feelRange(role, 'bounce')!
  const pad = h('button', { type: 'button', class: 'pad', 'aria-label': padLabel(role, spring) })
  const drop = h('span', { class: 'drop' })
  pad.append(drop)
  // A number box for one part of the spring.
  const box = (part: SpringPart, range: Range) =>
    h('input', { type: 'number', min: range.min, max: range.max, step: range.step, value: String(spring[part]), 'aria-label': `${role} ${part}, number` })
  const view: PadView = { pad, drop, response: box('response', across), bounce: box('bounce', up), line: h('p', { class: 'rep' }, sentence(spring)) }
  panel.pads.set(role, view)
  panel.watcher.observe(pad)

  // Sets the role, and brings every figure and the droplet to it. The box being typed in is left as it is.
  const apply = (next: SpringSpec, typedIn?: HTMLInputElement) => {
    feel({ [role]: next } as Partial<Feel>)
    if (typedIn != view.response) view.response.value = String(next.response)
    if (typedIn != view.bounce) view.bounce.value = String(next.bounce)
    view.line.textContent = sentence(next)
    pad.setAttribute('aria-label', padLabel(role, next))
    placeDrop(view, next, true)
    panel.refreshCode()
  }

  listen(pad, 'click', (event: MouseEvent) => {
    const now = roles()[role]!
    // A press of Enter or Space makes a click with no position: play the move again from the corner.
    if (!event.detail) {
      mover(drop).set({ x: 0, y: pad.clientHeight - drop.offsetHeight })
      return placeDrop(view, now, true)
    }
    const area = pad.getBoundingClientRect()
    const x = clamp((event.clientX - area.left) / area.width, { min: 0, max: 1 })
    const y = clamp((event.clientY - area.top) / area.height, { min: 0, max: 1 })
    apply({ response: Math.round(across.min + x * (across.max - across.min)), bounce: roundTo((1 - y) * up.max, BOUNCE_STEP) }, undefined)
  })
  listen(pad, 'keydown', (event: KeyboardEvent) => {
    const by = PAD_KEYS[event.key]
    if (!by) return
    event.preventDefault()
    const now = roles()[role]!
    // The pad shows bounce from 0 up; a bounce below 0, set in its box, is nudged within the whole range.
    const low = now.bounce < 0 ? up.min : 0
    apply({ response: clamp(now.response + by[0], across), bounce: roundTo(clamp(now.bounce + by[1], { min: low, max: up.max }), BOUNCE_STEP) })
  })

  // Applies a number typed in one of the boxes: inside its range as it is typed, anything else when the box is left, held
  // to the range.
  const typed = (entry: HTMLInputElement, part: SpringPart, range: Range, final: boolean) => {
    const next = entry.valueAsNumber
    if (!Number.isFinite(next)) return
    if (!final && (next < range.min || next > range.max)) return
    const value = clamp(next, range)
    if (final) entry.value = String(value)
    apply({ ...roles()[role]!, [part]: value }, final ? undefined : entry)
  }
  for (const [entry, part, range] of [[view.response, 'response', across], [view.bounce, 'bounce', up]] as const) {
    listen(entry, 'input', () => typed(entry, part, range, false))
    listen(entry, 'change', () => typed(entry, part, range, true))
  }

  return h(
    'div',
    { class: 'padw', title: FEEL_READS[role] },
    pad,
    h('span', { class: 'name' }, role),
    h('span', { class: 'reads' }, FEEL_READS[role] ?? ''),
    h('div', { class: 'boxes' }, view.response, MILLISECONDS, view.bounce, 'bounce'),
    view.line,
  )
}

// One non-spring role as a tumbler: a glass that fills with juice to its value, a transparent range over it for dragging
// and the keys, and a number box beneath for anything outside the range.
function tumbler(role: string): HTMLElement {
  const roles = feel() as unknown as Record<string, number>
  const control = feelControl(role) as Extract<Control, { min: number }>
  const start = widen(control, roles[role]!)
  const level = h('span', { class: 'lvl' })
  const range = h('input', { type: 'range', min: start.min, max: start.max, step: control.step, value: String(roles[role]), 'aria-label': role })
  const entry = h('input', { type: 'number', step: control.step, value: String(roles[role]), 'aria-label': `${role}, number` })
  // Fills the glass to the value.
  const fillGlass = () => level.style.setProperty('--p', `${clamp(((Number(range.value) - Number(range.min)) / (Number(range.max) - Number(range.min))) * 100, { min: 0, max: 100 })}%`)
  fillGlass()
  bindNumber(range, entry, (value) => {
    feel({ [role]: value } as Partial<Feel>)
    live!.refreshCode()
  }, fillGlass)
  return h('div', { class: 'tum', title: FEEL_READS[role] }, h('span', { class: 'glass' }, level), range, h('span', { class: 'name' }, role), entry)
}

// Every feel role: the springs as pads under their axis, then the tumblers in their groups.
function feelSection(): HTMLElement[] {
  const springs = FEEL_GROUPS.find((group) => group.name == 'Springs')!.roles
  return [
    h('p', { class: 'axis' }, h('span', {}, 'Quick'), h('span', {}, 'Bouncier upwards'), h('span', {}, 'Slow')),
    h('div', { class: 'pads' }, ...springs.map(padRow)),
    ...TUMBLER_GROUPS.flatMap(([name, roles]) => [h('h4', { class: 'sec' }, name), h('div', { class: 'tums' }, ...roles.map(tumbler))]),
  ]
}

// Changes one setting of one juice of a blend, or clears it, and defines the whole blend again.
function edit(name: string, index: number, key: string, value: unknown): void {
  const panel = live!
  const state = panel.blends.get(name)!
  state.spec = state.spec.map((juice, i) => {
    if (i != index) return juice
    const next = { ...juice } as Record<string, unknown>
    if (value === undefined) delete next[key]
    else next[key] = value
    return next as JuiceSpec
  })
  define(name, state.spec, state.options)
  panel.refreshCode()
}

// The label a setting's controls carry: "tap pop amount", or "tap, pop 2, amount" when the blend holds the juice more
// than once.
function labelFor(name: string, spec: JuiceSpec, key: string): string {
  const same = live!.blends.get(name)!.spec.filter((juice) => juice.type == spec.type)
  return same.length > 1 ? `${name}, ${spec.type} ${same.indexOf(spec) + 1}, ${key}` : `${name} ${spec.type} ${key}`
}

// One setting of a juice as a row: its value from the blend, else from the juice's own default.
function settingRow(name: string, index: number, spec: JuiceSpec, key: string, defaults: Record<string, unknown>): HTMLElement {
  const label = labelFor(name, spec, key)
  const fallback = defaults[key] ?? (SHARED_DEFAULTS as Record<string, unknown>)[key]
  const value = spec[key] ?? fallback
  let control: Control
  let placeholder: string | undefined
  if (value === undefined) {
    // A duration the juice works out for itself, or an ease it leaves to its own.
    const timed = key == 'duration'
    control = timed ? { kind: 'number', step: TIME_STEP_MS } : { kind: 'text' }
    placeholder = timed ? 'auto' : 'default'
  } else control = settingControl(key, value, fallback)
  return row(key, field(control, value, label, (next) => edit(name, index, key, next), placeholder))
}

// One juice of a blend: its own settings, then Timing, then any other shared setting the blend sets, then the rest
// under More. A juice the page has not registered says so in place of its controls.
function juiceBlock(name: string, index: number, spec: JuiceSpec): HTMLElement {
  if (spec.type == 'pause') {
    return h('div', { class: 'step' }, 'Then, once everything above has finished', settingRow(name, index, spec, 'duration', {}))
  }
  const out = h('div', { class: 'entry' }, h('div', { class: 'entry-name' }, spec.type))
  const def = lookup(spec.type) as FiredDef | undefined
  if (!def?.play) {
    const how = library.get(spec.type)?.[1]
    out.append(h('p', { class: 'note' }, `${spec.type} is not registered on this page, so there is nothing to tune here.${how ? ` Add ${how}.` : ''}`))
    return out
  }

  const defaults = def.defaults as Record<string, unknown>
  const own = [...new Set([...Object.keys(defaults), ...Object.keys(spec)])].filter((key) => key != 'type' && !SHARED.includes(key))
  const others = SHARED.filter((key) => !TIMING.includes(key))
  // A row for each of the named settings.
  const rows = (keys: string[]) => keys.map((key) => settingRow(name, index, spec, key, defaults))
  out.append(...rows(own))
  out.append(h('div', { class: 'group-label' }, 'Timing'), ...rows(TIMING))
  out.append(...rows(others.filter((key) => key in spec)))
  const rest = others.filter((key) => !(key in spec))
  out.append(h('details', { class: 'more' }, h('summary', {}, 'More'), ...rows(rest)))
  return out
}

// Plays a blend on its sample, and puts the sample back once its run has finished and rested. A sample played again
// before then is left alone.
function playSample(name: string, sample: HTMLElement): void {
  const panel = live!
  const turn = (panel.plays.get(sample) ?? 0) + 1
  panel.plays.set(sample, turn)
  const run = blend(name).play(sample)
  panel.stops.push(() => blend(name).stop(sample))
  // Waits out the rest period on the library's clock, then puts the sample back.
  const rest = guard(() => {
    const end = clock.now + SAMPLE_REST_MS
    const off = clock.add((_dt, now) => {
      if (now < end) return
      off()
      if (live == panel && panel.plays.get(sample) == turn) blend(name).stop(sample)
    })
    panel.undo.push(off)
  })
  run.finished.then(rest, rest)
}

// A blend's card: a sample of its own and a Play button that plays the blend on it, then each of its juices.
function blendCard(name: string): HTMLElement {
  const sample = h('div', { class: 'sample', 'aria-hidden': 'true' }, name)
  const play = droplet('o sm', [icon(PLAY_ICON), 'Play'], { 'aria-label': `Play ${name}` })
  listen(play, 'click', () => playSample(name, sample))
  const card = h('section', { class: 'card', 'aria-label': name }, h('div', { class: 'card-head' }, sample, play))
  card.append(...live!.blends.get(name)!.spec.map((spec, index) => juiceBlock(name, index, spec)))
  return card
}

// Shows a blend's card, with its chip pressed, and plays the blend on the card's sample when asked to.
function choose(name: string, play: boolean): void {
  const panel = live!
  panel.chosen = name
  for (const chip of panel.chips.children) chip.setAttribute('aria-pressed', String((chip as HTMLElement).dataset.blend == name))
  const card = blendCard(name)
  panel.card.replaceChildren(card)
  if (play) playSample(name, card.querySelector<HTMLElement>('.sample')!)
}

// Adds a chip, last in the row, for a blend. Pressing it chooses the blend and plays it.
function addChip(name: string): void {
  const panel = live!
  const chip = droplet('y sm', [name], { 'aria-pressed': String(name == panel.chosen), 'data-blend': name })
  listen(chip, 'click', () => choose(name, true))
  panel.chips.append(chip)
}

// The feel roles and every blend, drawn afresh from what the panel holds.
function fill(into: HTMLElement): void {
  const panel = live!
  panel.pads.clear()
  panel.watcher.disconnect()
  panel.chips = h('div', { class: 'chips' })
  panel.card = h('div', {})
  into.replaceChildren(...feelSection(), h('h4', { class: 'sec' }, 'Blends'), panel.chips, panel.card)
  for (const name of panel.blends.keys()) addChip(name)
  const first = panel.chosen && panel.blends.has(panel.chosen) ? panel.chosen : [...panel.blends.keys()][0]
  if (first) choose(first, false)
  else panel.card.append(h('p', { class: 'note' }, NO_BLENDS))
}

// Adds a chip, after the others, for each blend the page has defined since the panel last looked. What the blend is now
// counts as how it was when the panel found it, so Reset and Copy measure from there. Nothing else is redrawn.
function addNewBlends(): void {
  const panel = live!
  for (const name of definedNames()) {
    const found = panel.blends.has(name) ? undefined : defined(name)
    if (!found) continue
    const state: BlendState = { spec: copy([...found[0]]) as JuiceSpec[], options: copy(found[1]) }
    panel.blends.set(name, state)
    panel.openingBlends.set(name, copyBlends(new Map([[name, state]])).get(name)!)
    addChip(name)
    if (!panel.chosen) {
      panel.card.replaceChildren()
      choose(name, false)
    }
  }
}

// Opens the panel on the page, or returns the close of the one already open, and returns a function that closes it. What
// was tuned stays in effect after closing.
export function tune(): () => void {
  if (live) return live.close
  try {
    return open()
  } catch (error) {
    warn('The tuning panel could not open.', error)
    ;(live as Panel | undefined)?.close()
    return none
  }
}

// Builds the panel and puts it on the page.
function open(): () => void {
  const host = h('div', { [HOST_ATTRIBUTE]: '' })
  host.style.zIndex = String(config().zIndex + 1)
  const root = host.attachShadow({ mode: 'open' })
  const blends = new Map<string, BlendState>()
  for (const name of definedNames()) {
    const found = defined(name)
    if (found) blends.set(name, { spec: copy([...found[0]]) as JuiceSpec[], options: copy(found[1]) })
  }

  let closed = false
  const panel: Panel = {
    host,
    root,
    undo: [],
    stops: [],
    openingFeel: copy({ ...feel() }),
    openingBlends: copyBlends(blends),
    blends,
    chips: host,
    card: host,
    pads: new Map(),
    watcher: new ResizeObserver(
      guard(() => {
        for (const [role, view] of panel.pads) placeDrop(view, (feel() as unknown as Record<string, SpringSpec>)[role]!, false)
      }),
    ),
    moving: new WeakSet(),
    plays: new WeakMap(),
    // Takes the panel off the page. Called again after the panel is gone, or after another has opened, it does nothing
    // to that other panel.
    close() {
      if (closed) return
      closed = true
      panel.watcher.disconnect()
      for (const stop of panel.stops) {
        try {
          stop()
        } catch {}
      }
      for (const undo of panel.undo) undo()
      host.remove()
      if (live == panel) live = undefined
    },
    // Shows a line of feedback under the buttons; set once the panel is built.
    setStatus: () => {},
    // Rewrites the setup code shown, if it is showing; set once the panel is built.
    refreshCode: () => {},
  }
  live = panel

  // A scrolling box can take a tab stop of its own in some browsers; the controls inside are the stops.
  const body = h('div', { class: 'body', tabindex: -1 })
  const status = h('p', { class: 'status', role: 'status' })
  const code = h('textarea', { class: 'code', readOnly: true, hidden: true, 'aria-label': 'Setup code' })
  const copyButton = droplet('', ['Copy as setup code'])
  const resetButton = droplet('y', ['Reset'])
  const collapseButton = droplet('y icon', [icon(COLLAPSE_ICON)], { 'aria-label': 'Collapse', 'aria-expanded': 'true' })
  const tab = droplet('', ['Tune'], { hidden: true })
  const tray = h(
    'div',
    { class: 'panel' },
    h('div', { class: 'bar' }, h('h2', { class: 'title' }, 'Tune'), h('kbd', { 'aria-hidden': 'true' }, 'Esc'), collapseButton),
    body,
    h('div', { class: 'foot' }, code, copyButton, resetButton, status),
  )
  panel.setStatus = (text) => (status.textContent = text)
  panel.refreshCode = () => {
    if (!code.hidden) code.value = setupCode(changes(), usesScript())
  }

  // Keeps the panel still when the page's visitor, or the library's configuration, asks for reduced motion.
  const settle = () => host.toggleAttribute('data-still', reduced())
  // Collapses the tray to a tab at the corner, or opens it again.
  const collapse = (collapsed: boolean) => {
    settle()
    host.toggleAttribute('data-collapsed', collapsed)
    tray.hidden = collapsed
    tab.hidden = !collapsed
    collapseButton.setAttribute('aria-expanded', String(!collapsed))
  }
  settle()
  listen(collapseButton, 'click', () => {
    collapse(true)
    tab.focus()
  })
  listen(tab, 'click', () => {
    collapse(false)
    collapseButton.focus()
  })
  listen(root, 'keydown', (event: KeyboardEvent) => {
    if (event.key != 'Escape' || tray.hidden) return
    collapse(true)
    tab.focus()
  })

  listen(copyButton, 'click', () => {
    const text = setupCode(changes(), usesScript())
    code.value = text
    code.hidden = false
    if (!Object.keys(changes().feel).length && !changes().blends.length) return panel.setStatus(text)
    // The clipboard said no: select the code so it can be copied by hand.
    const refused = () => {
      code.focus()
      code.select()
      panel.setStatus(CLIPBOARD_REFUSED)
    }
    try {
      navigator.clipboard.writeText(text).then(guard(() => panel.setStatus('Copied. Paste it into your setup file.')), guard(refused))
    } catch {
      refused()
    }
  })

  listen(resetButton, 'click', () => {
    feel(copy(panel.openingFeel))
    for (const [name, state] of panel.openingBlends) {
      if (same(state, panel.blends.get(name))) continue
      define(name, copy(state.spec), copy(state.options))
    }
    panel.blends = copyBlends(panel.openingBlends)
    fill(body)
    panel.refreshCode()
    panel.setStatus('Back to how the page was when the panel opened.')
  })

  // A blend defined after the panel opened is listed once the pointer or focus comes to the panel.
  listen(host, 'pointerenter', () => {
    settle()
    addNewBlends()
  })
  listen(host, 'focusin', () => {
    settle()
    addNewBlends()
  })
  listen(host, 'pointerdown', settle)

  root.append(h('style', {}, STYLE), tab, tray)
  document.body.append(host)
  fill(body)
  return panel.close
}
