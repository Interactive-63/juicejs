// The logo in the header of these pages. Each letter gives under a press.
import { move } from '../crate/juice'
import { $, $$, after } from './page'

const UP = { response: 430, bounce: 0.5 }, DOWN = { response: 150, bounce: 0 }
// How long a pressed letter stays down once it is let go, ms.
const HELD = 70

/** Makes the letters give. */
export function startLogo(): void {
  const logo = $<SVGElement>('.logo svg')
  const letters = Object.fromEntries($$<SVGPathElement>('path', logo).map((path) => [path.dataset.letter!, move(path as unknown as HTMLElement)]))
  logo.addEventListener('pointerdown', ({ target }) => {
    const { letter } = (target as SVGElement).dataset
    if (!letter) return
    const pressed = letters[letter == 'dot' ? 'i' : letter]!, release = new AbortController()
    pressed.to({ scaleY: 0.66, scaleX: 1.22 }, { spring: DOWN })
    const up = () => {
      release.abort()
      after(HELD, () => pressed.to({ scaleY: 1, scaleX: 1 }, { spring: UP }))
    }
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, up, { signal: release.signal })
  })
}
