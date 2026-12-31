// Code that runs past the edge of its box fades out there, so it can be seen that there is more to scroll to.
import { $, $$, clamp } from './page'

// Everything that code scrolls sideways in.
const BOXES = '.block pre, .file pre, .scroller'
// The widest a fade is, px. It narrows to nothing as the last of the code comes into view.
const WIDEST = 48

// Fades each side of a box by how much code is out of sight there. The room round the code does not count.
function fade(box: HTMLElement): void {
  const seen = box.getBoundingClientRect(), code = $('code', box)!.getBoundingClientRect()
  const start = clamp(seen.left - code.left, 0, WIDEST), end = clamp(code.right - seen.right, 0, WIDEST)
  box.style.setProperty('--fade-start', `${start}px`)
  box.style.setProperty('--fade-end', `${end}px`)
  box.classList.toggle('runs-on', start + end > 0)
}

/** Keeps every code box on the page faded where it is cut off, until the page is left. */
export function startFades(signal: AbortSignal): void {
  // A box is measured again when it changes size and when what is in it does, as it is typed or another file is opened
  const resized = new ResizeObserver((entries) => {
    for (const box of new Set(entries.map(({ target }) => target.closest<HTMLElement>(BOXES)!))) fade(box)
  })
  for (const box of $$(BOXES)) {
    resized.observe(box)
    resized.observe(box.firstElementChild!)
    box.addEventListener('scroll', () => fade(box), { passive: true, signal })
  }
  signal.addEventListener('abort', () => resized.disconnect())
}
