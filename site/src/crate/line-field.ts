// The line under the crate: typed in, read back into the settings, played and copied.
import { demos } from './demos'
import * as J from './juice'
import { again, sized } from './knobs'
import { $, field } from './page'
import { lineOn } from './show-the-juice'
import { state } from './state'

// Listens to the line and its copy button.
export function listenToLine(): void {
  // The line can be typed in: any juice, or several, plays on the opened piece when Enter is pressed.
  field.addEventListener('input', () => {
    // A break that gets in some other way is taken out again, leaving the typing point at the end.
    if (/[\r\n]/.test(field.value)) {
      field.value = field.value.replace(/[\r\n]+/g, ' ').trimEnd()
      getSelection().selectAllChildren(field)
      getSelection().collapseToEnd()
    }
    sized()
  })
  // It stays one line: nothing typed, pasted or dropped puts a break in it.
  field.addEventListener('beforeinput', (e) => {
    const text = e.dataTransfer?.getData('text/plain') ?? e.data ?? ''
    const broken = /[\r\n]/.test(text)
    if (!broken && !['insertParagraph', 'insertLineBreak'].includes(e.inputType)) return
    e.preventDefault()
    if (broken) document.execCommand('insertText', false, text.trim().replace(/\s*[\r\n]+\s*/g, ' '))
  })
  // A press beside the text, inside its box, goes to the end of the line.
  field.parentElement.addEventListener('click', (e) => {
    if (e.target == field || document.activeElement == field) return
    field.focus()
    getSelection().selectAllChildren(field)
    getSelection().collapseToEnd()
  })
  let entered = ''
  // Reads what was typed into the settings, once it is finished with: at Enter or on leaving.
  function commit() {
    const p = state.open
    if (field.value == entered) return
    entered = field.value
    if (p?.def.kind != 'fired') return
    const read = J.parse(field.value).find((j) => j.type == p.def.name)
    for (const s of p.def.settings) p.values[s.name] = read?.[s.name] ?? (read ? s.default : p.values[s.name])
    p.refresh.forEach((fn) => fn())
    again()
  }
  field.addEventListener('focus', () => (entered = field.value))
  field.addEventListener('blur', commit)
  field.addEventListener('keydown', (e) => {
    if (e.key != 'Enter') return
    e.preventDefault()
    if (state.open?.def.kind == 'fired') demos.perform(state.open, field.value)
    commit()
  })
  $('#copy').addEventListener('click', async (e) => {
    const copy = e.currentTarget as HTMLElement
    try {
      await navigator.clipboard.writeText($('.lead').textContent + (field.value && `="${field.value}"`))
      copy.textContent = 'Copied'
      J.play('pop(0.1)', copy)
    } catch {
      field.select()
      copy.textContent = 'Selected'
    }
    setTimeout(() => (copy.textContent = state.lines ? lineOn(copy) : 'Copy'), 1400)
  })
}
