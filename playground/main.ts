// The playground's script: the retargetable box, one row per spring feel role with sliders that tune it, one row
// per transform juice whose inputs rewrite its attribute, the little the Intent and Motion specimens need, and
// the binder over the whole page.
import { feel, play, use } from '../src/index.js'
import { bind } from '../src/dom/index.js'
import { transform } from '../src/feedback/index.js'
import { drag, edge, magnetic, near, press, tilt } from '../src/intent/index.js'
import { become, follow, move, open, smooth, travel as travelJuice } from '../src/motion/index.js'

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

use(press, drag, edge, near, magnetic, tilt, travelJuice, open, become, smooth, follow)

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

// Create and delete, as in the feel reference: rows added at the top, up to seven, each removed by the stand-in for
// the dismiss blend (a shrink) and then taken out.
const LIST_NAMES = ['Homepage hero', 'Contact form', 'Pricing table', 'Case study: Harbour Cafe', 'Booking flow', 'Gallery', 'About the team', 'Service areas', 'Reviews', 'Quote builder']
const LIST_START_ROWS = 4
const LIST_MAX_ROWS = 7
const LEAVE = 'scale(-0.18, 140ms, mode:to)'
const list = document.querySelector<HTMLElement>('#mj-list')!
const listAdd = document.querySelector<HTMLButtonElement>('#list-add')!
let made = 0
// The add button says when the list is full.
function showAdd(): void {
  listAdd.disabled = list.querySelectorAll('.mj-row:not([data-leaving])').length >= LIST_MAX_ROWS
  listAdd.textContent = listAdd.disabled ? 'Remove a row to add more' : 'Add a row'
}
// A new row at the top of the list, with its remove button.
function addListRow(): void {
  const name = LIST_NAMES[made++ % LIST_NAMES.length]!
  const row = document.createElement('div')
  row.className = 'mj-row'
  row.id = `mj-row-${made}`
  row.innerHTML = '<span></span><button>Remove</button>'
  row.firstElementChild!.textContent = name
  const remove = row.lastElementChild as HTMLButtonElement
  remove.setAttribute('aria-label', `Remove ${name}`)
  remove.addEventListener('click', () => {
    if (row.hasAttribute('data-leaving')) return
    row.setAttribute('data-leaving', '')
    showAdd()
    play(LEAVE, row).finished.then(() => {
      row.remove()
      showAdd()
    })
  })
  list.prepend(row)
  showAdd()
}
for (let i = 0; i < LIST_START_ROWS; i++) addListRow()
listAdd.addEventListener('click', addListRow)

// Table sorting, with the feel reference's rows: a heading sorts by moving the row nodes, and again reverses.
const TABLE: { name: string; hours: number; due: string }[] = [
  { name: 'Workshop site', hours: 42, due: '2026-12-18' },
  { name: 'Booking flow', hours: 118, due: '2027-02-05' },
  { name: 'Parts catalogue', hours: 76, due: '2027-01-22' },
  { name: 'Annual audit', hours: 9, due: '2026-12-09' },
  { name: 'Client portal', hours: 164, due: '2027-03-12' },
  { name: 'Landing page', hours: 21, due: '2027-01-08' },
]
const tableBody = document.querySelector<HTMLElement>('#mj-body')!
const tableRows = new Map<HTMLElement, (typeof TABLE)[number]>()
for (const entry of TABLE) {
  const row = document.createElement('div')
  row.className = 'mj-tr'
  row.id = `mj-tr-${tableRows.size + 1}`
  const due = new Date(`${entry.due}T00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
  for (const text of [entry.name, `${entry.hours} h`, due]) row.append(Object.assign(document.createElement('span'), { textContent: text }))
  tableRows.set(row, entry)
  tableBody.append(row)
}
let sortKey = ''
let descending = false
document.querySelector('#mj-head')!.addEventListener('click', (event) => {
  const head = (event.target as Element).closest<HTMLElement>('button[data-key]')
  if (!head) return
  const key = head.dataset.key as keyof (typeof TABLE)[number]
  descending = sortKey == key ? !descending : false
  sortKey = key
  document.querySelectorAll('#mj-head button').forEach((button) => button.removeAttribute('aria-sort'))
  head.setAttribute('aria-sort', descending ? 'descending' : 'ascending')
  const sorted = [...tableRows].sort(([, a], [, b]) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (descending ? -1 : 1))
  tableBody.append(...sorted.map(([row]) => row))
})

// The accordion: a head opens its panel and closes the others, as the feel reference's does.
const heads = [...document.querySelectorAll<HTMLElement>('.mj-ac-head')]
for (const head of heads) {
  head.addEventListener('click', () => {
    const opening = head.getAttribute('aria-expanded') != 'true'
    for (const other of heads) {
      const expanded = other == head && opening
      other.setAttribute('aria-expanded', String(expanded))
      document.getElementById(other.getAttribute('aria-controls')!)!.setAttribute('juice-open', String(expanded))
    }
  })
}

// The card that becomes its page: a card hands its names to the page, which shows; the page hands them back and
// hides. Either can happen mid-move.
const sheet = document.querySelector<HTMLElement>('#mj-sheet')!
const sheetKicker = document.querySelector<HTMLElement>('#mj-sheet-kicker')!
const sheetTitle = document.querySelector<HTMLElement>('#mj-sheet-title')!
let openCard: HTMLElement | undefined
// Moves each named piece's juice-become from one element to the other.
function hand(from: Element[], to: Element[]): void {
  from.forEach((el, i) => {
    to[i]!.setAttribute('juice-become', el.getAttribute('juice-become')!)
    el.removeAttribute('juice-become')
  })
}
// The named pieces of a card or of the page: itself, its kicker and its title.
const pieces = (el: HTMLElement): Element[] => [el, el.querySelector('.mj-kicker')!, el.querySelector('.mj-title')!]
document.querySelector('#mj-cards')!.addEventListener('click', (event) => {
  const card = (event.target as Element).closest<HTMLElement>('.mj-card')
  if (!card || openCard) return
  openCard = card
  sheetKicker.textContent = card.querySelector('.mj-kicker')!.textContent
  sheetTitle.textContent = card.querySelector('.mj-title')!.textContent
  hand(pieces(card), pieces(sheet))
  sheet.hidden = false
  sheet.focus({ preventScroll: true })
})
// Sends the page back into its card.
function closeSheet(): void {
  if (!openCard) return
  hand(pieces(sheet), pieces(openCard))
  sheet.hidden = true
  openCard.focus({ preventScroll: true })
  openCard = undefined
}
sheet.addEventListener('click', closeSheet)
sheet.addEventListener('keydown', (event) => {
  if (['Escape', 'Enter', ' '].includes(event.key)) {
    event.preventDefault()
    closeSheet()
  }
})
// The progress bar, as the feel reference's: progress arrives in uneven chunks, and the bars follow it smoothly.
const PROGRESS_TOTAL_MS = 2600
const bars = [document.querySelector('#mj-progress')!, document.querySelector('#mj-bar')!]
const progressNumber = document.querySelector('#mj-num')!
// Sets the progress on both bars, 0 to 100.
function progress(value: number): void {
  bars.forEach((bar) => bar.setAttribute('data-value', String(value)))
  progressNumber.textContent = `${Math.round(value)}%`
}
document.querySelector('#mj-run')!.addEventListener('click', () => {
  let value = 0
  progress(0)
  // The next chunk arrives, and another is due after an uneven wait until it is complete.
  const next = () => {
    value = Math.min(100, value + 8 + Math.random() * 30)
    progress(value)
    if (value < 100) setTimeout(next, PROGRESS_TOTAL_MS * (0.1 + Math.random() * 0.25))
  }
  setTimeout(next, PROGRESS_TOTAL_MS * 0.12)
})

rewrite()
document.documentElement.classList.add('js')
bind(document)
