// The switch that turns every name into the line that moves it, the header's own controls included.
import { wave } from './drawing'
import * as J from './juice'
import { $, find, stage } from './page'
import { state } from './state'

// Listens to the switch.
export function listenToSwitch(): void {
  const knob = J.move($('.rail b'), { response: 330, bounce: 0.45 }), rail = J.move($('.rail i'), { response: 330, bounce: 0.2 })
  const labels = [...document.querySelectorAll('.nav a, .show .text, #copy')].map((el) => ({ el, name: el.textContent, from: el.closest('[juice-press]') }))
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
    for (const { el, name, from } of labels) {
      const own = from.hasAttribute('juice-hover') ? `juice-hover="${from.getAttribute('juice-hover')}"` : 'juice-press'
      el.textContent = state.lines ? own : name
      J.play('scramble(400)', el)
    }
    find.placeholder = state.lines ? 'spring()' : 'Find a juice'
  })
}
