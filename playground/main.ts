// The playground's script: the retargetable box, one row per spring feel role with sliders that tune it, one row
// per transform juice whose inputs rewrite its attribute, the little the Intent specimens need, and the binder
// over the whole page.
import { feel, use } from '../src/index.js'
import { bind } from '../src/dom/index.js'
import { transform } from '../src/feedback/index.js'
import { drag, edge, magnetic, near, press, tilt } from '../src/intent/index.js'
import { move } from '../src/motion/index.js'

type SpringRole = 'press' | 'snap' | 'travel' | 'open' | 'follow'

const ROLES: SpringRole[] = ['press', 'snap', 'travel', 'open', 'follow']
const MOVE_DISTANCE_PX = 240
const THROW_SPEED = 2000
const ROLE_DISTANCE_PX = 200
const RESPONSE_RANGE = { min: 50, max: 1500, step: 1 }
const BOUNCE_RANGE = { min: -1, max: 0.9, step: 0.01 }

const box = document.querySelector<HTMLElement>('#move-box')!
document.querySelector('#move-go')!.addEventListener('click', () => move(box).to({ x: MOVE_DISTANCE_PX }))
document.querySelector('#move-back')!.addEventListener('click', () => move(box).to({ x: 0 }))
document
  .querySelector('#move-throw')!
  .addEventListener('click', () => move(box).to({ x: MOVE_DISTANCE_PX }, { velocity: { x: THROW_SPEED } }))

const rows = document.querySelector('#role-rows')!
const readout = document.querySelector('#feel-readout')!
const runs: (() => void)[] = []

// Writes the five spring roles as they stand, one "role: response bounce" line each, ready to copy.
function showFeel(): void {
  readout.textContent = ROLES.map((role) => `${role}: ${feel()[role].response} ${feel()[role].bounce}`).join('\n')
}

// A labelled slider with its number beside it, calling onInput with the new value.
function slider(label: string, range: typeof RESPONSE_RANGE, value: number, onInput: (value: number) => void): HTMLElement {
  const wrap = document.createElement('label')
  const input = document.createElement('input')
  const output = document.createElement('output')
  Object.assign(input, { type: 'range', ...range, value: String(value) })
  output.textContent = String(value)
  input.addEventListener('input', () => {
    output.textContent = input.value
    onInput(Number(input.value))
  })
  wrap.append(label, input, output)
  return wrap
}

// One row: a run button, a box on a track that travels on the role's spring, and the role's two sliders.
function addRow(role: SpringRole): void {
  const row = document.createElement('div')
  row.className = 'role'
  const run = document.createElement('button')
  run.id = `run-${role}`
  run.textContent = role
  const track = document.createElement('div')
  track.className = 'track'
  const roleBox = document.createElement('div')
  roleBox.className = `box role-${role}`
  track.append(roleBox)
  const controls = document.createElement('div')
  controls.append(
    slider('Response', RESPONSE_RANGE, feel()[role].response, (response) => {
      feel({ [role]: { ...feel()[role], response } })
      showFeel()
    }),
    slider('Bounce', BOUNCE_RANGE, feel()[role].bounce, (bounce) => {
      feel({ [role]: { ...feel()[role], bounce } })
      showFeel()
    }),
  )
  row.append(run, controls, track)
  rows.append(row)

  // Each run sends the box to the other end of its track.
  let out = false
  const go = () => {
    out = !out
    move(roleBox, role).to({ x: out ? ROLE_DISTANCE_PX : 0 })
  }
  run.addEventListener('click', go)
  runs.push(go)
}

ROLES.forEach(addRow)
document.querySelector('#run-all')!.addEventListener('click', () => runs.forEach((run) => run()))
showFeel()

const TRAVEL_DISTANCE_PX = 200
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const DEFAULT_HOLD = 'lift'
const ON_THE_BOX = 'target:#fx-box'

use(...transform)
const fxSection = document.querySelector<HTMLElement>('#feedback')!
const fxBox = document.querySelector<HTMLElement>('#fx-box')!
const fxRows = document.querySelector('#fx-rows')!
const fxReadout = document.querySelector('#fx-readout')!
const intensityInput = document.querySelector<HTMLInputElement>('#fx-intensity')!
const holdSelect = document.querySelector<HTMLSelectElement>('#fx-hold-juice')!
const holdPad = document.querySelector('#fx-hold-pad')!
const playAll = document.querySelector('#play-all')!
// Values changed from each juice's defaults, by juice name.
const changed: Record<string, Record<string, number>> = {}

// A juice written as an attribute value with its changed values, and any extra arguments after them.
function callOf(name: string, ...extra: string[]): string {
  const args = [...Object.entries(changed[name] ?? {}).map(([key, value]) => `${key}:${value}`), ...extra]
  return args.length ? `${name}(${args.join(', ')})` : name
}

// Writes each play button's juice-click from the inputs, the hold pad's juice-hover from the select, and the
// section's juice-intensity from the slider. The readout shows the attributes to copy onto an element of
// your own, where they play on that element.
function rewrite(): void {
  for (const def of transform) document.querySelector(`#play-${def.name}`)!.setAttribute('juice-click', callOf(def.name, ON_THE_BOX))
  playAll.setAttribute('juice-click', transform.map((def) => callOf(def.name, ON_THE_BOX)).join(' '))
  holdPad.setAttribute('juice-hover', callOf(holdSelect.value, ON_THE_BOX))
  fxSection.setAttribute('juice-intensity', intensityInput.value)
  const lines = transform
    .filter((def) => Object.keys(changed[def.name] ?? {}).length)
    .map((def) => `juice-click="${callOf(def.name)}"`)
  if (intensityInput.value != '1') lines.push(`juice-intensity="${intensityInput.value}"`)
  fxReadout.textContent = lines.join('\n') || 'Nothing changed from the defaults.'
}

// One row: a play button and a number input for each numeric default of the juice.
for (const def of transform) {
  const row = document.createElement('div')
  row.className = 'juice'
  const button = document.createElement('button')
  button.id = `play-${def.name}`
  button.textContent = def.name
  row.append(button)
  changed[def.name] = {}
  for (const [key, value] of Object.entries(def.defaults)) {
    if (typeof value != 'number') continue
    const label = document.createElement('label')
    const input = document.createElement('input')
    Object.assign(input, { type: 'number', id: `${def.name}-${key}`, value: String(value), step: value % 1 ? '0.01' : '1' })
    input.addEventListener('input', () => {
      const next = Number(input.value)
      if (input.value == '' || next == value) delete changed[def.name]![key]
      else changed[def.name]![key] = next
      rewrite()
    })
    label.append(key, input)
    row.append(label)
  }
  fxRows.append(row)
  holdSelect.add(new Option(def.name, def.name, false, def.name == DEFAULT_HOLD))
}

intensityInput.addEventListener('input', () => {
  document.querySelector('#fx-intensity-value')!.textContent = intensityInput.value
  rewrite()
})
holdSelect.addEventListener('change', rewrite)
document
  .querySelector<HTMLInputElement>('#fx-authored')!
  .addEventListener('change', (event) => fxBox.classList.toggle('authored', (event.target as HTMLInputElement).checked))

// While the travel switch is on, the box crosses the stage and back on its own spring, over and over. Under
// reduced motion each crossing lands at once, so the box crosses once and stays.
const travelSwitch = document.querySelector<HTMLInputElement>('#fx-travel')!
let out = false
function travel(): void {
  if (!travelSwitch.checked) return void move(fxBox).to({ x: 0 })
  out = !out
  const leg = move(fxBox).to({ x: out ? TRAVEL_DISTANCE_PX : 0 })
  if (!matchMedia(REDUCED_MOTION_QUERY).matches) void leg.settled.then(travel)
}
travelSwitch.addEventListener('change', travel)

// The Whens section is attributes only, apart from this button, which stands in for a page announcing an event.
document.querySelector('#when-dispatch')!.addEventListener('click', () => document.dispatchEvent(new CustomEvent('cart-added')))

// How long slide to confirm shows it is done before going back, as in the feel reference.
const SLIDE_DONE_MS = 1600
// The Intent roles the section tunes: [role, min, max, step].
const INTENT_ROLES: ['coast' | 'give' | 'lean', number, number, number][] = [
  ['coast', 0, 600, 5],
  ['give', 0.1, 2, 0.01],
  ['lean', 0, 15, 0.5],
]

use(press, drag, edge, near, magnetic, tilt)

// The toggle knows which state is "on": a click flips it and moves the knob, a drag decides it.
const toggle = document.querySelector<HTMLElement>('#toggle')!
const toggleKnob = document.querySelector<HTMLElement>('#toggle-knob')!
let on = false
// Shows the toggle's state to the page and to assistive technology.
function showToggle(next: boolean): void {
  on = next
  toggle.setAttribute('aria-checked', String(on))
  document.querySelector('#toggle-label')!.textContent = on ? 'On' : 'Off'
}
toggle.addEventListener('click', () => {
  showToggle(!on)
  toggleKnob.setAttribute('juice-at', on ? 'end' : 'start')
})
toggleKnob.addEventListener('juice:dragend', (event) => showToggle((event as CustomEvent<{ at: string }>).detail.at == 'end'))

// Slide to confirm completes on Enter or Space (a click with no pointer), and goes back a moment after completing.
const slideKnob = document.querySelector<HTMLElement>('#slide-knob')!
slideKnob.addEventListener('click', (event) => event.detail || slideKnob.setAttribute('juice-at', 'end'))
slideKnob.addEventListener('juice:snap', (event) => {
  if ((event as CustomEvent<{ at: string }>).detail.at == 'end') setTimeout(() => slideKnob.setAttribute('juice-at', 'start'), SLIDE_DONE_MS)
})

// Writes the Intent roles as they stand, with the three specimens' attributes, ready to copy.
const intentReadout = document.querySelector('#intent-readout')!
function showIntent(): void {
  const roles = INTENT_ROLES.map(([role]) => `${role}: ${feel()[role]}`)
  const specimens = ['#slide-knob', '#toggle-knob', '#throw-card'].map((selector) => {
    const el = document.querySelector(selector)!
    return ['juice-drag', 'juice-snap', 'juice-at'].filter((name) => el.hasAttribute(name)).map((name) => `${name}="${el.getAttribute(name)}"`).join(' ')
  })
  intentReadout.textContent = [...roles, '', ...specimens].join('\n')
}
const intentRoles = document.querySelector('#intent-roles')!
for (const [role, min, max, step] of INTENT_ROLES) {
  intentRoles.append(
    slider(role, { min, max, step }, feel()[role], (value) => {
      feel({ [role]: value })
      showIntent()
    }),
  )
}
showIntent()

rewrite()
document.documentElement.classList.add('js')
bind(document)
