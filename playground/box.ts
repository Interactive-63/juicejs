// The Juice Box page's script: registers what the Box names, turns the Box on and binds, then wires the page's own
// controls: the dialog's opener, the progress bar's Advance, and the reduced motion switch.
import { config, define, use } from '../src/index.js'
import { box } from '../src/box/index.js'
import { bind } from '../src/dom/index.js'
import { audio, blends, haptics, transform } from '../src/feedback/index.js'
import { press } from '../src/intent/index.js'
import { open, smooth } from '../src/motion/index.js'

// How far Advance moves the bar, and where it wraps round to.
const PROGRESS_STEP = 30
const PROGRESS_START = 10

use(...transform, ...audio, ...haptics, press, open, smooth)
define(blends)
const undo = box()
bind(document)

const dialog = document.querySelector<HTMLDialogElement>('#dialog')!
document.querySelector('#open-dialog')!.addEventListener('click', () => dialog.showModal())

// Advance sets the bar's value attribute, which the Box's smooth follows.
const progress = document.querySelector<HTMLProgressElement>('#progress')!
document.querySelector('#advance')!.addEventListener('click', () => {
  const next = Number(progress.getAttribute('value')) + PROGRESS_STEP
  progress.setAttribute('value', String(next > progress.max ? PROGRESS_START : next))
})

document.querySelector<HTMLInputElement>('#reduced')!.addEventListener('change', (event) =>
  config({ reducedMotion: (event.target as HTMLInputElement).checked ? 'on' : 'auto' }),
)

// The page's own handle on the Box, for the browser suite.
declare global {
  interface Window {
    juiceBox: { undo: () => void; box: typeof box }
  }
}
window.juiceBox = { undo, box }
document.body.dataset.ready = ''
