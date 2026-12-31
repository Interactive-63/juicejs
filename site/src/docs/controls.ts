// The controls these pages share: choosing one of a few, a switch, and the buttons that copy code.
import { move, play } from '../crate/juice'
import { $, $$, after } from './page'

// How long a button says that it has copied, ms.
const SAYS_SO = 1400

/** Marks one of a row of radio buttons as chosen or not. Only the chosen one is reached by the Tab key. */
export function choose(button: HTMLElement, on: boolean): void {
  button.setAttribute('aria-checked', String(on))
  button.tabIndex = on ? 0 : -1
}

// Copies the code nearest a button, in the way it is being shown.
function copy(button: HTMLElement): void {
  const from = button.closest('.block, .code, .file')
  const text = $<HTMLTextAreaElement>('textarea', from)?.value ?? $$('pre', from).find((each) => each.offsetHeight).textContent
  navigator.clipboard?.writeText(text).then(() => {
    button.textContent = 'Copied'
    play('pop(0.12)', button)
    after(SAYS_SO, () => (button.textContent = 'Copy'))
  }, () => {})
}

/** Makes every row of radio buttons work, by press and by arrow key, and every button that copies. A radio button sends `picked` when it is chosen. */
export function listenToControls(): void {
  document.addEventListener('click', ({ target }) => {
    const button = (target as Element).closest<HTMLElement>('[role=radio], [data-copy]')
    if (!button) return
    if (button.matches('[data-copy]')) return copy(button)
    for (const each of $$('[role=radio]', button.closest('[role=radiogroup]'))) choose(each, each == button)
    button.dispatchEvent(new CustomEvent('picked', { bubbles: true }))
  })
  document.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const button = (event.target as Element).closest<HTMLElement>('[role=radio]')
    if (!step || !button) return
    event.preventDefault()
    const all = $$('[role=radio]', button.closest('[role=radiogroup]')), next = all[(all.indexOf(button) + step + all.length) % all.length]
    next.focus()
    next.click()
  })
}

/** Makes a switch slide, and says when it is turned. */
export function toggle(button: HTMLElement, turned: (on: boolean) => void): void {
  const thumb = move($('.rail b', button), 'snap'), fill = move($('.rail i', button), 'snap')
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-checked') != 'true'
    button.setAttribute('aria-checked', String(on))
    thumb.to({ x: on ? 28 : 0 })
    fill.to({ x: on ? 63 : 0 })
    turned(on)
  })
}
