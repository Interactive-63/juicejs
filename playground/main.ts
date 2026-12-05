// The playground's script: the retargetable box, and one row per spring feel role with sliders that tune it.
import { feel } from '../src/index.js'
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
