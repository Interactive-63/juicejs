// The playground's script: the retargetable box, one row per spring feel role with sliders that tune it,
// and one row per transform juice with inputs for its numeric values.
import { blend, feel, use, type Blend, type JuiceSpec } from '../src/index.js'
import { transform } from '../src/feedback/index.js'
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
const ALL = 'all nine'
const DEFAULT_HOLD = 'lift'

use(...transform)
const fxBox = document.querySelector<HTMLElement>('#fx-box')!
const fxRows = document.querySelector('#fx-rows')!
const fxReadout = document.querySelector('#fx-readout')!
const intensityInput = document.querySelector<HTMLInputElement>('#fx-intensity')!
const holdSelect = document.querySelector<HTMLSelectElement>('#fx-hold-juice')!
// Values changed from each juice's defaults, by juice name.
const changed: Record<string, Record<string, number>> = {}
// One blend per juice, and one for all nine, made again when a value changes so a replay interrupts the last.
const blends = new Map<string, Blend>()
let held: Blend | undefined

// The juice's spec: its type and every value changed from its default.
const specOf = (name: string): JuiceSpec => ({ type: name, ...changed[name] })

// The blend for one juice, or for all nine together.
function blendFor(name: string): Blend {
  let found = blends.get(name)
  if (!found) {
    found = blend(name == ALL ? transform.map((def) => specOf(def.name)) : [specOf(name)])
    blends.set(name, found)
  }
  return found
}

// Plays a juice, or all nine, at the intensity on the slider.
function playFx(name: string): void {
  blendFor(name).play(fxBox, { intensity: Number(intensityInput.value) })
}

// Writes every changed value, one juice to a line, ready to copy.
function showChanged(): void {
  const lines = Object.entries(changed)
    .filter(([, values]) => Object.keys(values).length)
    .map(([name, values]) => `${name}: ${Object.entries(values).map(([key, value]) => `${key} ${value}`).join(', ')}`)
  if (intensityInput.value != '1') lines.push(`intensity: ${intensityInput.value}`)
  fxReadout.textContent = lines.join('\n') || 'Nothing changed from the defaults.'
}

// One row: a play button and a number input for each numeric default of the juice.
for (const def of transform) {
  const row = document.createElement('div')
  row.className = 'juice'
  const button = document.createElement('button')
  button.id = `play-${def.name}`
  button.textContent = def.name
  button.addEventListener('click', () => playFx(def.name))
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
      blends.delete(def.name)
      blends.delete(ALL)
      showChanged()
    })
    label.append(key, input)
    row.append(label)
  }
  fxRows.append(row)
  holdSelect.add(new Option(def.name, def.name, false, def.name == DEFAULT_HOLD))
}

document.querySelector('#play-all')!.addEventListener('click', () => playFx(ALL))
intensityInput.addEventListener('input', () => {
  document.querySelector('#fx-intensity-value')!.textContent = intensityInput.value
  showChanged()
})
document.querySelector('#fx-hold')!.addEventListener('click', () => {
  const next = blendFor(holdSelect.value)
  if (held != next) held?.release(fxBox)
  held = next
  held.hold(fxBox, { intensity: Number(intensityInput.value) })
})
document.querySelector('#fx-release')!.addEventListener('click', () => held?.release(fxBox))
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
showChanged()
