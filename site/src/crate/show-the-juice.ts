// The switch that turns every name into the line that moves it, the header's own controls included.
import type { Run } from '../../../src/index.js'
import { wave } from './drawing'
import * as J from './juice'
import { $, find, stage } from './page'
import { state } from './state'

// What a header control or the copy button reads while the switch is on: what moves it, from its own attributes.
export const lineOn = (el: Element) => (el.hasAttribute('juice-hover') ? `juice-hover="${el.getAttribute('juice-hover')}"` : 'juice-press')

// Listens to the switch.
export function listenToSwitch(): void {
  const knob = J.move($('.rail b'), { response: 330, bounce: 0.45 }), rail = J.move($('.rail i'), { response: 330, bounce: 0.2 })
  const labels = [...document.querySelectorAll('.nav a, .show .text, #copy')].map((el) => ({ el, name: el.textContent, from: el.closest('[juice-press]'), run: null as Run | null }))
  const button = $('#show')
  button.addEventListener('click', () => {
    state.lines = !state.lines
    button.setAttribute('aria-checked', String(state.lines))
    knob.to({ x: state.lines ? 28 : 0 })
    rail.to({ x: state.lines ? 62 : 0 })
    const at = button.getBoundingClientRect(), over = stage.getBoundingClientRect()
    state.from = { x: at.left + at.width / 2 - over.left, y: at.top - over.top }
    wave.to(state.lines ? Math.hypot(over.width, over.height) + 200 : 0)
    // The header's own controls say what moves them, read from their own attributes.
    for (const label of labels) {
      const { el, name, from } = label
      // One still scrambling puts its old text back as it stops, so it is stopped before the new text goes in.
      label.run?.stop()
      el.textContent = state.lines ? lineOn(from) : name
      // While it reads as a line, the link or button keeps the name it had.
      state.lines ? from.setAttribute('aria-label', name) : from.removeAttribute('aria-label')
      label.run = J.play('scramble(400)', el)
    }
    find.placeholder = state.lines ? 'spring()' : 'Find a juice'
  })
}
